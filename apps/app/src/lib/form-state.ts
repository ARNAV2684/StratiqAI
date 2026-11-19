/** What a form's server action sends back to the form (see `components/action-form.tsx`). */
export interface FormState {
  /** Something went wrong. Shown as an alert. */
  error?: string;
  /** It worked, and the person stays on the page. Shown as a status message. */
  notice?: string;
  /** Problems with single fields, by field name. */
  fieldErrors?: Record<string, string>;
}

export const EMPTY_FORM_STATE: FormState = {};

/** Reads a text field from a form: trimmed, and never longer than `max`. */
export function text(formData: FormData, name: string, max = 500): string {
  const value = formData.get(name);
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** A lower-cased email address, or null when it doesn't look like one. */
export function emailField(formData: FormData, name = 'email'): string | null {
  const value = text(formData, name, 320).toLowerCase();
  return EMAIL.test(value) ? value : null;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** An id field that must be a UUID, or null when it isn't one (stabilization ST3). */
export function uuidField(formData: FormData, name: string): string | null {
  const value = text(formData, name, 40).toLowerCase();
  return UUID.test(value) ? value : null;
}
