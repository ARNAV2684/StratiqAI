// A small, capped test of Nova's chat voice on real ElevenLabs (polish, 5 Dec 2026; Arnav: "Up to 3,000
// characters (Recommended)", then "Go").
//   pnpm exec tsx scripts/ai/voice-test.mts --report <claude-live-run.md> --out <folder> --max-chars 3000 [--balance]
// It is charged: about 1 credit per character on eleven_v4. It runs only with ELEVENLABS_API_KEY and
// ELEVENLABS_VOICE_ID in the environment (never printed). `--balance` only reads the plan's credits (free) and
// stops. Otherwise it takes Claude's answers from a live-run report, makes the same spoken lines the chat makes
// (`spokenSummary` on arrival, `spokenParts` for "Listen" on the first answer), and stops before any line that
// would take the total past --max-chars. Each line is saved as an mp3 beside a short report.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { spokenParts, spokenSummary } from '../../packages/ui/src/nova/companion/speech';

// The same model and setting as the app's voice route (`apps/app/src/app/api/nova/voice/route.ts`).
const MODEL = 'eleven_v4';
const VOICE_SETTINGS = { stability: 0.5 };

const args = process.argv.slice(2);
const flag = (name: string) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};
const key = process.env.ELEVENLABS_API_KEY;
const voice = process.env.ELEVENLABS_VOICE_ID;
if (!key || !voice) {
  console.error('No ELEVENLABS_API_KEY or ELEVENLABS_VOICE_ID: nothing was run, nothing was charged.');
  process.exit(1);
}

async function credits() {
  const r = await fetch('https://api.elevenlabs.io/v1/user/subscription', {
    headers: { 'xi-api-key': key! },
  });
  if (!r.ok) return `could not read (${r.status})`;
  const s = (await r.json()) as { tier?: string; character_count?: number; character_limit?: number };
  const left = (s.character_limit ?? 0) - (s.character_count ?? 0);
  return `${s.tier ?? 'plan'}: ${(s.character_count ?? 0).toLocaleString('en-US')} of ${(s.character_limit ?? 0).toLocaleString('en-US')} credits used, ${left.toLocaleString('en-US')} left`;
}

const before = await credits();
console.error(`Balance: ${before}`);
if (args.includes('--balance')) process.exit(0);

const reportPath = flag('--report');
const out = flag('--out') ?? 'voice-test';
const maxChars = Number(flag('--max-chars') ?? '3000');
if (!reportPath) throw new Error('Give --report <claude-live-run.md>');

// "### id · question", a blank line, then the answer up to "**Numbers shown:**" or "**How sure:**" or "**Check:**".
const report = readFileSync(reportPath, 'utf8');
const answers = [
  ...report.matchAll(/^### (\S+) · (.+)\n\n([\s\S]*?)\n\n\*\*(?:Numbers shown|How sure|Check):/gm),
].map((m) => ({ id: m[1]!, question: m[2]!, text: m[3]!.trim() }));

const lines: { name: string; question: string; kind: string; text: string }[] = [];
for (const a of answers)
  lines.push({ name: a.id, question: a.question, kind: 'on arrival', text: spokenSummary(a.text) });
const first = answers[0];
if (first)
  spokenParts(first.text).forEach((text, i) =>
    lines.splice(1 + i, 0, {
      name: `${first.id}-listen-${i + 1}`,
      question: first.question,
      kind: 'Listen',
      text,
    }),
  );

mkdirSync(out, { recursive: true });
let used = 0;
const rows: string[] = [];
let skipped = 0;
for (const line of lines) {
  if (used + line.text.length > maxChars) {
    skipped++;
    continue;
  }
  const res = await fetch(
    `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voice)}?output_format=mp3_44100_128`,
    {
      method: 'POST',
      headers: { 'xi-api-key': key, 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
      body: JSON.stringify({ text: line.text, model_id: MODEL, voice_settings: VOICE_SETTINGS }),
    },
  );
  if (!res.ok) {
    console.error(`  · ${line.name}: ElevenLabs answered ${res.status}; stopping`);
    break;
  }
  used += line.text.length;
  const file = `${line.name}.mp3`;
  writeFileSync(join(out, file), Buffer.from(await res.arrayBuffer()));
  console.error(`  · ${line.name}: ${line.text.length} characters`);
  rows.push(
    `### ${line.name} (${line.kind}) · ${line.question}\n\n\`${file}\` · ${line.text.length} characters\n\n> ${line.text}\n`,
  );
}

const after = await credits();
writeFileSync(
  join(out, 'README.md'),
  [
    '# Nova’s chat voice on real ElevenLabs: a small test',
    '',
    `Model ${MODEL}, stability ${VOICE_SETTINGS.stability} (the app's voice route). Answers: Claude's, from \`${reportPath.split(/[\\/]/).pop()}\`. Each line is exactly what the chat would send: the first two sentences when an answer arrives, and the whole first answer for "Listen".`,
    '',
    `**${rows.length} lines, ${used.toLocaleString('en-US')} characters** (cap ${maxChars.toLocaleString('en-US')}).${skipped ? ` ${skipped} line(s) left out to stay under the cap.` : ''}`,
    '',
    `Balance before: ${before}. After: ${after}.`,
    '',
    ...rows,
  ].join('\n'),
);
console.error(
  `\n${rows.length} lines, ${used} characters. Balance after: ${after}. Report: ${join(out, 'README.md')}`,
);
