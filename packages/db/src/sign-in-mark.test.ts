import { expect, it } from 'vitest';
import { signInMark } from './sign-in-mark';

it('marks a login without keeping its address: the same for one address and key, different for any other', () => {
  const mark = signInMark('olga@acme.test', 'key-1');
  expect(mark).toMatch(/^[0-9a-f]{32}$/);
  expect(signInMark(' Olga@Acme.test ', 'key-1')).toBe(mark);
  expect(signInMark('mia@acme.test', 'key-1')).not.toBe(mark);
  expect(signInMark('olga@acme.test', 'key-2')).not.toBe(mark);
});
