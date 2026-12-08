# Redesign: the number check

Checks that the redesigned dashboard shows the same numbers as the old one. The plan is `REDESIGN-PLAN.md` in Arnav's
`master-plan` folder.

1. **Record** what every page shows, with the dev server running:
   `node scripts/redesign/record.mjs --base http://localhost:3015 --out ../redesign-baseline/new`
   (`--only sandbox/forecast` for one page). It spends nothing and changes nothing: Nova's chat and voice, anything
   that writes, and every other website are refused.
2. **Compare** it with the old dashboard's recording:
   `node scripts/redesign/compare.mjs --old ../redesign-baseline/old --new ../redesign-baseline/new --run ../redesign-baseline/sandbox-run.json`

`WRONG` and `MISSING` fail. "To look at" (in `compare.txt`) is for a person: new numbers that need a source, and
buttons, links, headings or charts whose name changed.

`../redesign-baseline` is outside the repo on purpose: it holds the test company's frozen figures, and the repo is
public. `apps/app/vitest.freeze.config.mts` makes that frozen copy again.

## What it can't see

- **Which label a plain number sits beside.** A clickable figure (`data-drill`) carries its own name, so it is checked
  exactly. Other numbers are only checked as being on the page. So in the redesign, make a figure clickable wherever
  the old page did, and read Health Check, Decision Lab and the Command Center's words against the old pictures.
- **New chart scales.** Since step 4 the charts have their own scales, so the old ones' side labels ("$35K", "'25") show as
  `MISSING`. Read the list: anything but a scale label is a real miss.
- **The shape of a chart.** Its labels are checked; its lines and bars are not.
- **Signed-in pages:** a real what-if, Nova's answers, saving, team invites, refreshing QuickBooks or Stripe. These
  are tested by hand in step 9.
