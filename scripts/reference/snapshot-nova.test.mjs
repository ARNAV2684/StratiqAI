import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { snapshot, snapshotFiles } from './snapshot-nova.mjs';

let root;
const write = (path, text) => {
  const file = join(root, ...path.split('/'));
  mkdirSync(join(file, '..'), { recursive: true });
  writeFileSync(file, text);
};

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'snapshot-nova-'));
  write('nova/README.md', '# Nova\n');
  write('nova/package.json', '{}\n');
  write('nova/src/pages/Command.tsx', 'export {};\n');
  write('nova/src/engine/metrics.ts', 'export const x = 1;\n');
  write('nova/docs/01-DESIGN-SYSTEM.md', '# Console\n');
  write('nova/docs/screenshots/home.png', 'png');
  write('nova/docs/mascot-options/index.html', '<html></html>');
  write('nova/public/voice/nova-01.mp3', 'mp3');
  write('nova/node_modules/react/index.js', '');
  write('nova/demo-video/out.mp4', '');
  write('out/nova/stale.txt', 'old snapshot\n');
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

describe('snapshot-nova', () => {
  it('takes the code, the configs and the written docs only', () => {
    expect(snapshotFiles(join(root, 'nova'))).toEqual([
      'README.md',
      'package.json',
      'src/engine/metrics.ts',
      'src/pages/Command.tsx',
      'docs/01-DESIGN-SYSTEM.md',
    ]);
  });

  it('replaces the old snapshot, copies byte for byte and writes a manifest; the source is untouched', () => {
    const out = join(root, 'out', 'nova');
    expect(snapshot({ source: join(root, 'nova'), out, log: () => {} })).toBe(5);
    expect(existsSync(join(out, 'stale.txt'))).toBe(false);
    expect(readFileSync(join(out, 'src', 'pages', 'Command.tsx'), 'utf8')).toBe('export {};\n');
    expect(existsSync(join(out, 'public'))).toBe(false);
    const manifest = readFileSync(join(out, 'MANIFEST.md'), 'utf8');
    expect(manifest).toContain('Read-only');
    expect(manifest).toContain('`src/engine/metrics.ts`');
    expect(existsSync(join(root, 'nova', 'public', 'voice', 'nova-01.mp3'))).toBe(true);
  });
});
