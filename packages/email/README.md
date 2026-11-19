# @stratiq/email

Sending email. With `RESEND_API_KEY` set, through Resend. Otherwise: in CI, to the throwaway stack's mail catcher (`MAILPIT_URL`); on a developer's machine, printed to the server log (`[email, not sent] …`), so nothing is ever sent by accident.

## Templates

`src/templates/` holds one React Email component per email, plus its subject line and example values. `renderEmail(name, props)` returns the subject, the HTML and a plain-text version. Every template is listed in `templates` (used by the preview page and the tests). The catalogue for people is `docs/runbooks/emails.md`.

Text a visitor typed is always escaped by React, so a form can never inject markup into an email.
