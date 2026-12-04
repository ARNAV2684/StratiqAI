// S12.2.1 · The capture job on pretend deps: suggestions go to the chat's person, from the question's exact
// sentences, never twice, never to someone who can't keep them; and the job's result holds no words.
import { describe, expect, it, vi } from 'vitest';
import { standInCapturer } from './capture';
import { readCaptureRequest, runCaptureJob, type CaptureJobDeps } from './job';

const CO = 'c0000000-0000-4000-8000-00000000000a';
const CHAT = 'd0000000-0000-4000-8000-000000000001';
const Q = 'e0000000-0000-4000-8000-000000000001';
const OWNER = 'a0000000-0000-4000-8000-000000000001';
const request = { companyId: CO, conversationId: CHAT, messageId: Q };

function deps(text: string | null, known: string[] = []) {
  const propose = vi.fn<CaptureJobDeps['propose']>(async () => '10000000-0000-4000-8000-000000000001');
  const d: CaptureJobDeps = {
    capturer: standInCapturer(),
    question: vi.fn(async () => (text === null ? null : { chatUserId: OWNER, text })),
    known: vi.fn(async () => known),
    propose,
  };
  return { d, propose };
}

describe('runCaptureJob', () => {
  it('suggests the question’s statements to the chat’s person, as written', async () => {
    const { d, propose } = deps('We plan to hire two engineers in March. What does that do to runway?');
    expect(await runCaptureJob(d, request)).toEqual({ status: 'suggested', count: 1 });
    expect(propose).toHaveBeenCalledExactlyOnceWith({
      companyId: CO,
      chatUserId: OWNER,
      conversationId: CHAT,
      messageId: Q,
      sentence: 'We plan to hire two engineers in March',
      kind: 'plan',
      confidence: 0.6,
    });
  });

  it('a question it can’t find, or with nothing to suggest, writes nothing', async () => {
    const missing = deps(null);
    expect(await runCaptureJob(missing.d, request)).toEqual({ status: 'skipped', why: 'not_found' });
    const plain = deps('What is my runway?');
    expect(await runCaptureJob(plain.d, request)).toEqual({ status: 'skipped', why: 'nothing_to_suggest' });
    expect(missing.propose).not.toHaveBeenCalled();
    expect(plain.propose).not.toHaveBeenCalled();
  });

  it('nothing close to a kept or suggested memory is suggested again', async () => {
    const { d, propose } = deps('We plan to hire two engineers in March.', ['Hiring two engineers in March']);
    expect(await runCaptureJob(d, request)).toEqual({ status: 'skipped', why: 'already_known' });
    expect(propose).not.toHaveBeenCalled();
  });

  it('a viewer’s chat: the database refuses, and the job stops quietly', async () => {
    const { d, propose } = deps(
      'We plan to hire two engineers in March. We will raise a seed round in June.',
    );
    propose.mockRejectedValueOnce(
      Object.assign(new Error('proposeMemory: the database refused it'), { code: '42501' }),
    );
    expect(await runCaptureJob(d, request)).toEqual({ status: 'not_allowed' });
    expect(propose).toHaveBeenCalledOnce();
  });

  it('S12.4.2: memory paused before the job ran: it ends quietly, no throw, no retry', async () => {
    const { d, propose } = deps(
      'We plan to hire two engineers in March. We will raise a seed round in June.',
    );
    propose.mockRejectedValueOnce(
      Object.assign(new Error('proposeMemory: memory is paused'), { code: 'memory_paused' }),
    );
    expect(await runCaptureJob(d, request)).toEqual({ status: 'skipped', why: 'paused' });
    expect(propose).toHaveBeenCalledOnce();
  });

  it('any other failure is thrown, so the job retries', async () => {
    const { d, propose } = deps('We plan to hire two engineers in March.');
    propose.mockRejectedValueOnce(new Error('network'));
    await expect(runCaptureJob(d, request)).rejects.toThrow('network');
  });

  it('its result names counts only, never a word of the chat', async () => {
    const { d } = deps('We plan to hire two engineers in March.');
    expect(JSON.stringify(await runCaptureJob(d, request))).not.toMatch(/engineer|March/);
  });
});

describe('readCaptureRequest', () => {
  it('takes three ids and nothing else', () => {
    expect(readCaptureRequest({ ...request, extra: 'x' })).toEqual(request);
    expect(readCaptureRequest({ ...request, messageId: 'not-an-id' })).toBeNull();
    expect(readCaptureRequest({ companyId: CO })).toBeNull();
    expect(readCaptureRequest(null)).toBeNull();
  });
});
