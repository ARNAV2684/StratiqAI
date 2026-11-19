import { describe, it, expect } from 'vitest';
import { isLocalHost } from './health-access';

describe('isLocalHost', () => {
  it.each(['localhost', 'localhost:3000', '127.0.0.1:3000', '[::1]:3000', 'app.localhost:3000', 'LOCALHOST'])(
    'treats %s as local',
    (host) => {
      expect(isLocalHost(host)).toBe(true);
    },
  );

  it.each([
    'app.stratiqai.ai',
    'stratiqai-git-main.vercel.app',
    'localhost.evil.com',
    '127.0.0.1.nip.io',
    '',
    null,
    undefined,
  ])('treats %s as public', (host) => {
    expect(isLocalHost(host)).toBe(false);
  });
});
