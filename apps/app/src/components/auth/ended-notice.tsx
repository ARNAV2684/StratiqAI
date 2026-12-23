import { alertNotice } from '@/components/styles';

/** On the sign-in page, for someone whose sign-in ended by itself (security sprint SEC3.D). */
export function EndedNotice() {
  return (
    <p role="status" className={`mb-5 ${alertNotice}`}>
      You were signed out to keep your numbers safe. It happens after an hour without activity, and after 12
      hours at most.
    </p>
  );
}
