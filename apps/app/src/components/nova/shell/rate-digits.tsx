'use client';
/**
 * Decimal places on growth rates (polish item 8): the root layout passes the remembered choice in, every
 * page reads it with `useRateDigits()`, and Settings changes it.
 */
import { createContext, useContext, useState, type ReactNode } from 'react';
import { Segmented } from '@stratiq/ui/nova';
import {
  DEFAULT_RATE_DIGITS,
  RATE_DIGIT_CHOICES,
  saveRateDigits,
  type RateDigits,
} from '@/lib/shell/rate-digits';

const Ctx = createContext<[RateDigits, (d: RateDigits) => void]>([DEFAULT_RATE_DIGITS, () => {}]);

export function RateDigitsProvider({ initial, children }: { initial: RateDigits; children: ReactNode }) {
  const [digits, setDigits] = useState<RateDigits>(initial);
  const set = (d: RateDigits) => {
    saveRateDigits(d);
    setDigits(d);
  };
  return <Ctx.Provider value={[digits, set]}>{children}</Ctx.Provider>;
}

/** How many decimal places growth rates are written with, and a way to change it. */
export const useRateDigits = () => useContext(Ctx);

/** The Settings control: 1, 2, 3 or 4 places, with an example. */
export function RateDigitsControl() {
  const [digits, setDigits] = useRateDigits();
  const example = (5236 / 10000).toFixed(digits);
  return (
    <div data-slot="rate-digits">
      <div className="font-semibold">Decimal places on growth rates</div>
      <p className="mt-1 text-sm text-muted">
        How rates like monthly revenue growth are written, for example +{example}% a month. Your numbers are
        kept at full precision either way.
      </p>
      <div className="mt-3">
        <Segmented
          label="Decimal places on growth rates"
          options={RATE_DIGIT_CHOICES.map((d) => ({ id: String(d), label: String(d) }))}
          value={String(digits)}
          onChange={(v: string) => setDigits(Number(v) as RateDigits)}
        />
      </div>
    </div>
  );
}
