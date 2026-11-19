'use client';

import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import {
  Button,
  DataTable,
  DrillDownDrawer,
  Explain,
  PrivacyProvider,
  ToastProvider,
  formatDate,
  formatMoney,
  useToast,
} from '@stratiq/ui';
import type { Column, DateRangeValue } from '@stratiq/ui';
import { drillMeta, drills } from '../mock-data';
import type { SourceRow } from '../mock-data';

/* ------------------------------------------------------------------ date range */

interface RangeState {
  range: DateRangeValue;
  setRange: (value: DateRangeValue) => void;
  /** How many history months the chosen preset shows. Slicing a finished series is not a calculation. */
  monthsShown: number;
}

const presetMonths: Record<string, number> = { '3m': 3, '6m': 6, '12m': 12, ytd: 10, all: 24 };

const RangeContext = createContext<RangeState>({
  range: { preset: '12m', compare: true },
  setRange: () => undefined,
  monthsShown: 12,
});
export const useRange = () => useContext(RangeContext);

/* ------------------------------------------------------------------ drill-down */

interface DrillState {
  openDrill: (id: string) => void;
}
const DrillContext = createContext<DrillState>({ openDrill: () => undefined });
export const useDrill = () => useContext(DrillContext);

/* ------------------------------------------------------------------ ask panel */

interface AskState {
  open: boolean;
  /** A question waiting in the composer, from "Ask about this". */
  prefill: string;
  openAsk: (question?: string) => void;
  closeAsk: () => void;
}
const AskContext = createContext<AskState>({
  open: false,
  prefill: '',
  openAsk: () => undefined,
  closeAsk: () => undefined,
});
export const useAsk = () => useContext(AskContext);

const rowColumns: Column<SourceRow>[] = [
  { key: 'date', header: 'Date', value: (r) => r.date, render: (r) => formatDate(r.date), sortable: true },
  { key: 'description', header: 'Description', value: (r) => r.description },
  { key: 'source', header: 'Source', value: (r) => r.source },
  { key: 'group', header: 'Category or plan', value: (r) => r.group, sortable: true },
  {
    key: 'amount',
    header: 'Amount',
    value: (r) => r.amount,
    render: (r) => formatMoney(r.amount),
    numeric: true,
    sortable: true,
  },
];

function DrillDrawer({
  id,
  onClose,
  onAsk,
}: {
  id: string | null;
  onClose: () => void;
  onAsk: (question: string) => void;
}) {
  const { toast } = useToast();
  const drill = id ? drills[id] : undefined;
  const groups = drill ? Array.from(new Set(drill.rows.map((r) => r.group))) : [];
  return (
    <DrillDownDrawer
      open={Boolean(drill)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={drill?.title ?? ''}
      value={drill?.value}
      meta={drillMeta}
      footer={
        <>
          <Button
            variant="secondary"
            onClick={() =>
              toast('Prototype: the full table opens as its own page in the real app.', { tone: 'info' })
            }
          >
            Open full table
          </Button>
          <Button variant="ghost" onClick={onClose}>
            Close
          </Button>
        </>
      }
    >
      {drill ? (
        <>
          <section aria-label="What this number means">
            <Explain
              term={drill.title}
              plain={drill.plain}
              formula={drill.formula}
              maths={drill.maths}
              note={drillMeta}
              defaultOpen
              onAsk={() => onAsk(drill.question)}
            />
          </section>
          <section aria-label="The rows behind this number">
            <h3 className="sq-heading" style={{ marginBottom: 'var(--sq-space-3)' }}>
              {drill.rowsCaption}
            </h3>
            <DataTable
              caption={drill.rowsCaption}
              columns={rowColumns}
              rows={drill.rows}
              getRowId={(r) => r.id}
              searchPlaceholder="Search these rows"
              filters={
                groups.length > 1
                  ? groups.map((g) => ({ id: g, label: g, predicate: (r: SourceRow) => r.group === g }))
                  : []
              }
              pageSize={8}
              exportFileName={`${drill.id}-rows-mock`}
            />
          </section>
        </>
      ) : null}
    </DrillDownDrawer>
  );
}

/** Everything the prototype's screens share: privacy, toasts, the date range, the drill-down drawer, the Ask panel. */
export function PrototypeProviders({ children }: { children: ReactNode }) {
  const [range, setRange] = useState<DateRangeValue>({ preset: '12m', compare: true });
  const [drillId, setDrillId] = useState<string | null>(null);
  const [ask, setAsk] = useState({ open: false, prefill: '' });

  const openAsk = useCallback((question?: string) => setAsk({ open: true, prefill: question ?? '' }), []);
  const closeAsk = useCallback(() => setAsk((a) => ({ ...a, open: false })), []);

  const rangeValue = useMemo(
    () => ({ range, setRange, monthsShown: presetMonths[range.preset] ?? 12 }),
    [range],
  );
  const drillValue = useMemo(() => ({ openDrill: (id: string) => setDrillId(id) }), []);
  const askValue = useMemo(() => ({ ...ask, openAsk, closeAsk }), [ask, openAsk, closeAsk]);

  return (
    <PrivacyProvider>
      <ToastProvider>
        <RangeContext.Provider value={rangeValue}>
          <AskContext.Provider value={askValue}>
            <DrillContext.Provider value={drillValue}>
              {children}
              <DrillDrawer
                id={drillId}
                onClose={() => setDrillId(null)}
                onAsk={(question) => {
                  setDrillId(null);
                  openAsk(question);
                }}
              />
            </DrillContext.Provider>
          </AskContext.Provider>
        </RangeContext.Provider>
      </ToastProvider>
    </PrivacyProvider>
  );
}
