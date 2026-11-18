import { describe, it, expect } from 'vitest';
import { scanDiff } from './secret-scan.mjs';

// The fake keys are assembled at run time so this file never contains something key-shaped.
const fake = (prefix, n) => prefix + 'a1B2c3D4e5F6g7H8i9J0k1L2m3N4o5P6q7R8s9T0'.slice(0, n);
const diffOf = (file, ...added) =>
  `diff --git a/${file} b/${file}\n+++ b/${file}\n${added.map((l) => '+' + l).join('\n')}\n`;

describe('pre-commit secret scan', () => {
  it('blocks a fake Stripe key', () => {
    const found = scanDiff(diffOf('src/a.ts', `const k = "${fake('sk_test_', 30)}";`));
    expect(found).toHaveLength(1);
    expect(found[0].rule).toMatch(/Stripe/);
    expect(found[0].line).not.toContain(fake('sk_test_', 30)); // the finding never echoes the key
  });

  it('blocks webhook secrets, Anthropic keys, JWTs and private keys', () => {
    const jwt = [
      'eyJhbGciOiJIUzI1NiIsInR5cCI6',
      'eyJpc3MiOiJzdXBhYmFzZSIsInJvbGUiOiJzZXJ2aWNl',
      'abcdefghijklmnopqrstuvwxyz0123456789',
    ].join('.');
    const found = scanDiff(
      diffOf(
        'x.md',
        fake('whsec_', 34),
        fake('sk-ant-', 36),
        jwt,
        '-----BEGIN RSA ' + 'PRIVATE KEY-----',
        `whsec_local_${'ab'.repeat(18)}`,
      ),
    );
    expect(found).toHaveLength(5);
  });

  it('ignores removed lines and ordinary code', () => {
    const diff = `+++ b/a.ts\n-const old = "${fake('sk_test_', 30)}";\n+const key = process.env.STRIPE_DATA_SANDBOX_KEY;\n+const short = "sk_test_same";\n`;
    expect(scanDiff(diff)).toEqual([]);
  });
});
