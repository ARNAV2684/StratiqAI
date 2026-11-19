# @stratiq/email

Sending email. Locally every message goes to the mail catcher at http://127.0.0.1:54324. The Resend adapter is built and stays off until `RESEND_API_KEY` is set.

## Templates

`src/templates/` holds one React Email component per email, plus its subject line and example values. `renderEmail(name, props)` returns the subject, the HTML and a plain-text version. Every template is listed in `templates` (used by the preview page and the tests). The catalogue for people is `docs/runbooks/emails.md`.

Text a visitor typed is always escaped by React, so a form can never inject markup into an email.
