/** Whether a break-glass access is still open: not closed, and not past its end (S3.4.6). */
export function isBreakGlassOpen(
  access: { closed_at: string | null; expires_at: string },
  now: number = Date.now(),
): boolean {
  return !access.closed_at && new Date(access.expires_at).getTime() > now;
}
