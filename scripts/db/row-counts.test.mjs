// Security sprint SEC1.G: the restore drill's row-count comparison.
import { describe, it, expect } from 'vitest';
import { compareCounts, maskUrl } from './row-counts.mjs';

describe('restore drill row counts', () => {
  it('reports nothing when every table matches', () => {
    expect(compareCounts({ companies: 2, memberships: 5 }, { memberships: 5, companies: 2 })).toEqual([]);
  });

  it('reports tables whose counts differ or exist on one side only', () => {
    expect(compareCounts({ companies: 2, leads: 1 }, { companies: 1, invites: 3 })).toEqual([
      { table: 'companies', before: 2, after: 1 },
      { table: 'invites', before: null, after: 3 },
      { table: 'leads', before: 1, after: null },
    ]);
  });

  it('never prints a password', () => {
    expect(maskUrl('postgresql://postgres:s3cret@db.example.co:5432/postgres')).toBe(
      'postgresql://postgres:***@db.example.co:5432/postgres',
    );
  });
});
