// Redesign, step 1 (8 Dec 2026) · Puts two recordings side by side and says what the new one got wrong or lost.
//
//   node scripts/redesign/compare.mjs --old ../redesign-baseline/old --new ../redesign-baseline/new
//        [--run ../redesign-baseline/sandbox-run.json]  also checks Sandbox Co's figures against its saved run
//        [--only sandbox/forecast]                      only the pages rebuilt so far
//
// WRONG and MISSING fail. "to look at" is for a person: a redesign may rename a button on purpose.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const MONTHS = 'January February March April May June July August September October November December'.split(
  ' ',
);

const MONTH = new RegExp(`(?:${MONTHS.join('|')}) [0-9]{4}`, 'g');

/** Every number and month a page says: "$736,461", "−2.5%", "9", "August 2027". */
export function tokens(text) {
  const months = text.match(MONTH) ?? [];
  const numbers = text.match(/[−+-]?\$?\d[\d,]*(?:\.\d+)?(?:[KMB]\b|%)?/g) ?? [];
  return new Set([...months, ...numbers.map((n) => n.replace(/,$/, '').replace(/^-/, '−'))]);
}

/** A shown figure as a number, with how far rounding lets it be from the truth. Null when it shows no number. */
export function shownValue(text) {
  const m = text.match(/([−-]?)\+?\$?(\d[\d,]*)(\.\d+)?([KMB])?/);
  if (!m) return null;
  const scale = { K: 1e3, M: 1e6, B: 1e9 }[m[4]] ?? 1;
  const decimals = (m[3]?.length ?? 1) - 1;
  const size = Number(m[2].replaceAll(',', '') + (m[3] ?? ''));
  return { value: (m[1] ? -size : size) * scale, slack: 0.5 * 10 ** -decimals * scale + 1e-9 };
}

const PER_UNIT = { cents: 100, bp: 100, ppm: 10_000, months_x100: 100, count: 1 };

/** Why a shown figure doesn't match its saved row, or null when it does. */
export function againstSaved(text, row) {
  const shown = shownValue(text);
  if (!row || row.value === null) return shown ? 'shows a number, but none is saved' : null;
  if (row.unit === 'yyyymm') {
    const want = `${MONTHS[(row.value % 100) - 1]} ${Math.floor(row.value / 100)}`;
    // ADR-0101: a case whose money never runs out says "Not applicable", with the month in the line under it.
    const never = row.metric === 'cash_flow_positive_month' && text === 'Not applicable';
    return never || text.includes(want) ? null : `saved as ${want}`;
  }
  const per = PER_UNIT[row.unit];
  if (!per) return `unit ${row.unit} is not one a screen shows`;
  if (!shown) return `saved as ${row.value / per}, shows no number`;
  return Math.abs(shown.value - row.value / per) <= shown.slack ? null : `saved as ${row.value / per}`;
}

const byKey = (figures) => {
  const map = new Map();
  for (const f of figures) map.set(f.key, (map.get(f.key) ?? new Set()).add(f.text));
  return map;
};
const said = (page) => tokens([page.words, ...page.numbers, ...page.figures.map((f) => f.text)].join(' \n '));
const lost = (a, b) => [...a].filter((x) => !new Set(b).has(x));

/** One page, old against new. */
export function comparePage(old, now) {
  const wrong = [];
  const missing = [];
  const look = [];
  if (!now) return { wrong, missing: ['the whole page'], look };
  const nowFigures = byKey(now.figures);
  for (const [key, texts] of byKey(old.figures)) {
    const has = nowFigures.get(key);
    if (!has) missing.push(`figure ${key} (${[...texts].join(' / ')})`);
    else for (const t of lost(has, texts)) wrong.push(`${key}: was ${[...texts].join(' / ')}, now ${t}`);
  }
  for (const n of lost(said(old), said(now))) missing.push(`number ${n}`);
  for (const n of lost(said(now), said(old))) look.push(`new number ${n}: where does it come from?`);
  for (const part of ['headings', 'controls', 'links', 'marks', 'charts'])
    for (const x of lost(new Set(old[part] ?? []), now[part] ?? [])) look.push(`${part}: gone: ${x}`);
  for (const e of now.errors) wrong.push(`page error: ${e}`);
  return { wrong, missing, look };
}

/** A recording's figures against the saved run they were read from. */
export function compareToRun(record, results, set = 'sandbox/') {
  const rows = new Map(results.map((r) => [`${r.metric}|${r.period}|${r.scenario}`, r]));
  const wrong = [];
  let checked = 0;
  for (const [id, page] of Object.entries(record)) {
    if (!id.startsWith(set)) continue;
    for (const f of page.figures) {
      checked += 1;
      const why = againstSaved(f.text, rows.get(f.key));
      if (why) wrong.push(`${id}: ${f.key} shows ${f.text}: ${why}`);
    }
  }
  return { wrong, checked };
}

function main() {
  const arg = (name) => {
    const i = process.argv.indexOf(`--${name}`);
    return i < 0 ? null : process.argv[i + 1];
  };
  const read = (p) => JSON.parse(readFileSync(p, 'utf8'));
  const only = arg('only') ?? '';
  const pick = (r) => Object.fromEntries(Object.entries(r).filter(([id]) => id.startsWith(only)));
  const old = pick(read(join(arg('old'), 'record.json')));
  const now = pick(read(join(arg('new'), 'record.json')));
  const lines = [];
  let bad = 0;
  if (!Object.keys(old).length) throw new Error('nothing to compare');
  for (const [id, page] of Object.entries(old)) {
    const { wrong, missing, look } = comparePage(page, now[id]);
    bad += wrong.length + missing.length;
    for (const x of wrong) lines.push(`WRONG    ${id}: ${x}`);
    for (const x of missing) lines.push(`MISSING  ${id}: ${x}`);
    for (const x of look) lines.push(`to look at  ${id}: ${x}`);
  }
  let checked = 0;
  if (arg('run')) {
    const truth = compareToRun(now, read(arg('run')).run.results);
    checked = truth.checked;
    bad += truth.wrong.length;
    for (const x of truth.wrong) lines.push(`WRONG    against the saved run: ${x}`);
    if (!checked) throw new Error('no figure was checked against the saved run');
  }
  writeFileSync(join(arg('new'), 'compare.txt'), lines.join('\n') + '\n');
  const compared = Object.values(old).reduce((t, p) => t + p.figures.length, 0);
  console.log(
    lines
      .filter((l) => !l.startsWith('to look'))
      .slice(0, 60)
      .join('\n'),
  );
  console.log(
    `${Object.keys(old).length} pages, ${compared} figures compared, ${checked} checked against the saved run: ` +
      `${bad} wrong or missing, ${lines.length - bad} to look at`,
  );
  process.exitCode = bad ? 1 : 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
