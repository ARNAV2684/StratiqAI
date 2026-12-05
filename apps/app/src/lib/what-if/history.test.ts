// S10 chunk F · The saved versions and the decisions history: who, when, why, which version, what changed
// and Nova's prediction, looked up from the read API's rows. The change names are the ones the database's
// `save_custom_change` records (migration 20261130154613: revenue_growth, cost_growth, cap_first_year,
// cap_second_year, hires).
import type { AssumptionVersion, DecisionEvent, Prediction, SavedPrediction } from '@stratiq/db/decisions';
import { describe, expect, it } from 'vitest';
import { FORMER_TEAMMATE, changesInWords, historyView, namesOf, versionsView } from './history';
import { saveReply } from './save';

const names = namesOf([
  { user_id: 'u-owner', email: 'owner@example.com', full_name: 'A. K.' },
  { user_id: 'u-admin', email: 'admin@example.com', full_name: null },
]);

const prediction: Prediction = {
  asOf: '2026-11-19',
  custom: {
    runwayStatus: 'runs_out',
    runwayMonth: 202707,
    runwayMonthsFromNow: 9,
    lowestBalanceCents: -147_775_700,
    lowestBalanceMonth: 202810,
  },
  base: {
    runwayStatus: 'runs_out',
    runwayMonth: 202711,
    runwayMonthsFromNow: 13,
    lowestBalanceCents: -57_775_700,
    lowestBalanceMonth: 202810,
  },
};

const choices = {
  revenueGrowthPpm: null,
  costGrowthPpm: null,
  capFirstYearPpm: null,
  capSecondYearPpm: null,
};
const version = (n: number, id: string, createdBy: string): AssumptionVersion => ({
  id,
  version: n,
  effectiveAt: `2026-12-0${n}T10:00:00Z`,
  reason: `Reason ${n}`,
  createdBy,
  choices: { ...choices, hires: [{ people: n, monthlyCostCents: 1_500_000, startMonth: '2027-03' }] },
});

describe('the saved versions', () => {
  it('each version carries who saved it and Nova’s prediction from its save day', () => {
    const saved: SavedPrediction[] = [
      {
        decisionEventId: 'e2',
        occurredAt: '2026-12-02T10:00:00Z',
        assumptionSetId: 's2',
        engineRunId: 'r2',
        reason: 'Reason 2',
        prediction,
      },
    ];
    const view = versionsView([version(2, 's2', 'u-admin'), version(1, 's1', 'u-gone')], saved, names);
    expect(view.map((v) => [v.version, v.by, v.prediction?.custom.runwayMonth ?? null])).toEqual([
      // Review fix 15 (6 Dec 2026): a member with no name is "A teammate", never their email.
      [2, 'A teammate', 202707],
      [1, FORMER_TEAMMATE, null],
    ]);
    expect(view[0]!.choices.hires).toEqual([
      { people: 2, monthlyCostCents: 1_500_000, startMonth: '2027-03' },
    ]);
  });
});

describe('the decisions history', () => {
  const event = (over: Partial<DecisionEvent>): DecisionEvent => ({
    id: 'e1',
    occurredAt: '2026-12-02T10:00:00Z',
    kind: 'assumptions_saved',
    actorId: 'u-owner',
    reason: 'Hiring two engineers if the seed closes',
    assumptionSetId: 's3',
    engineRunId: 'r3',
    subjectId: null,
    changes: ['revenue_growth', 'hires'],
    prediction,
    answer: null,
    ...over,
  });

  it('names the person, the version and what changed, in words', () => {
    const page = historyView({ events: [event({})], next: null }, names, new Map([['s3', 3]]));
    expect(page.entries[0]).toMatchObject({
      by: 'A. K.',
      version: 3,
      changed: 'revenue growth and hires',
      reason: 'Hiring two engineers if the seed closes',
    });
  });

  it('a teammate who has left shows as "A former teammate"; the system as StratiqAI', () => {
    const page = historyView(
      {
        events: [
          event({ id: 'a', actorId: 'u-gone' }),
          event({
            id: 'b',
            actorId: null,
            kind: 'bank_account_confirmed',
            assumptionSetId: null,
            answer: true,
          }),
        ],
        next: { occurredAt: '2026-12-01T10:00:00Z', id: 'b' },
      },
      names,
      new Map(),
    );
    expect(page.entries.map((e) => e.by)).toEqual([FORMER_TEAMMATE, 'StratiqAI']);
    expect(page.entries[1]).toMatchObject({ version: null, answer: true });
    expect(page.next).toEqual({ occurredAt: '2026-12-01T10:00:00Z', id: 'b' });
  });

  it('lists the changes in the founder’s words', () => {
    expect(changesInWords(['cap_first_year'])).toBe('the first-year cap');
    expect(changesInWords(['revenue_growth', 'cost_growth', 'cap_second_year'])).toBe(
      'revenue growth, expense growth and the second-year cap',
    );
    expect(changesInWords([])).toBeNull();
    expect(changesInWords(null)).toBeNull();
  });
});

describe('the save door’s reply', () => {
  it('a save answers its version, what changed and Nova’s prediction', () => {
    expect(
      saveReply({ status: 'saved', version: 4, savedAfterVersion: null, changes: ['hires'], prediction }),
    ).toEqual({
      status: 200,
      body: { ok: true, version: 4, savedAfterVersion: null, changed: 'hires', prediction },
    });
  });

  it('a refusal keeps the save’s own plain words', () => {
    expect(saveReply({ status: 'refused', problems: ['Nothing has changed since version 3.'] })).toEqual({
      status: 422,
      body: { ok: false, problems: ['Nothing has changed since version 3.'] },
    });
  });

  it('a clash says someone just saved', () => {
    const message = 'Someone just saved a change. Reload to see it, then try again.';
    expect(saveReply({ status: 'clash', message })).toEqual({
      status: 409,
      body: { ok: false, problems: [message] },
    });
  });
});
