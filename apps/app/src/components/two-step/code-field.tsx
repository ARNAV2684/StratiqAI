import { input, label } from '@/components/styles';

/** The 6-digit code from the person's authenticator app. Phones and password managers can fill it in. */
export function CodeField({ id = 'code', autoFocus = false }: { id?: string; autoFocus?: boolean }) {
  return (
    <div>
      <label htmlFor={id} className={label}>
        6-digit code
      </label>
      <input
        id={id}
        name="code"
        type="text"
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={7}
        required
        autoFocus={autoFocus}
        className={`mt-1 text-lg tracking-[0.3em] tabular-nums ${input}`}
      />
    </div>
  );
}
