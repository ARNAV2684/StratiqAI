import { buttonQuiet } from './styles';

/**
 * A step that asks "are you sure?" first (SEC2.E). A native disclosure around a plain form, like the company
 * switcher: it works without JavaScript and from the keyboard.
 */
export function ConfirmAction({
  label,
  question,
  confirm,
  action,
  fields = {},
}: {
  label: string;
  question: string;
  confirm: string;
  action: (formData: FormData) => Promise<void>;
  fields?: Record<string, string>;
}) {
  return (
    <details className="max-w-[15rem] text-right" data-slot="confirm-action">
      <summary className={`cursor-pointer list-none [&::-webkit-details-marker]:hidden ${buttonQuiet}`}>
        {label}
      </summary>
      <form action={action} className="mt-2xs">
        {Object.entries(fields).map(([name, value]) => (
          <input key={name} type="hidden" name={name} value={value} />
        ))}
        <p className="text-sm text-muted">{question}</p>
        <button type="submit" className="btn mt-2xs">
          {confirm}
        </button>
      </form>
    </details>
  );
}
