// Redesign · Which pages and states are recorded, old and new. A state is a page, a set of numbers and a link.
const ROOMS = ['command', 'lab', 'health-check', 'forecast', 'revenue', 'spending', 'alerts', 'report'];
const TOUR_ONLY = ['ask', 'memory', 'connections', 'settings'];
/** The date ranges that change what a page shows: the default, a short one with Compare, and everything. */
const VIEWS = ['', '?range=3m&compare=1', '?range=all'];
/** The pages with the Worst, Base and Best choice. Base is the default. */
const CASED = ['command', 'forecast'];

const rooms = (set, root, pages) =>
  pages.flatMap((page) =>
    VIEWS.flatMap((view) =>
      (CASED.includes(page) ? ['Base', 'Worst', 'Best'] : [null]).map((scenario) => ({
        id: `${set}/${page}${view}${scenario ? `#${scenario}` : ''}`,
        set,
        page,
        path: `${root}/${page}${view}`,
        scenario,
        shot: view === '' && (scenario === null || scenario === 'Base'),
      })),
    ),
  );

const one = (set, page, path) => ({ id: `${set}/${path}`, set, page, path, scenario: null, shot: true });

export const STATES = [
  // Sandbox Co's frozen run (local only), then the practice company's, which is made up and public.
  ...rooms('sandbox', '/design/frozen', ROOMS),
  ...rooms('tour', '/design/app', ROOMS),
  ...TOUR_ONLY.map((p) => one('tour', p, `/design/app/${p}`)),
  // What a company sees when something is missing, late or broken.
  one('states', 'still-reading', '/design/real-run/still-reading'),
  ...['failed', 'partial', 'broken', 'loading', 'first', 'quiet', 'short'].map((s) =>
    one('states', 'command', `/design/real-run/command?state=${s}`),
  ),
  ...['alerts', 'report', 'memory', 'lab', 'spending', 'revenue'].map((p) =>
    one('states', p, `/design/real-run/${p}`),
  ),
];
