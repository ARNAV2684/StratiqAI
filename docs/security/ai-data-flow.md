# What leaves our app for AI

Back to the [security index](README.md).

Security sprint SEC5.B, written from the code on 23 Dec 2026. Two outside AI services are used: **Anthropic** (Claude writes Nova's answers) and **ElevenLabs** (Nova's voice). Both are called from our server, so their keys never reach a browser.

## Anthropic: when Nova answers a question

Only when real Claude is switched on (`NOVA_LIVE_MODEL=1` and a key; the sample-company tour also needs `NOVA_PRACTICE_LIVE=1`). Otherwise the free stand-in answers on our own server and nothing is sent.

| Sent                              | What it holds                                                                                                                                                                                                                                                                                                       |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The question                      | The founder's own words                                                                                                                                                                                                                                                                                             |
| The chat so far                   | At most the last 12 messages of the same chat: questions and Nova's answers                                                                                                                                                                                                                                         |
| Nova's instructions and tool list | The same for everyone; no company's data                                                                                                                                                                                                                                                                            |
| Memories that fit the question    | At most 5, and at most 3 of the founder's preferences: each one's words, its kind, where it came from and how fresh it is. None while memory is paused                                                                                                                                                              |
| What Nova's tools read            | Only what the question needs, for the asking company: saved figures with their months; names of customers, vendors, accounts and plans; the records behind a number (date, name, description, amount), up to 50 a page; saved what-ifs and decisions with their reasons; action items; when each source last synced |
| Our own record numbers            | The saved run's id, and the ids of the records and items above, so an answer can open them                                                                                                                                                                                                                          |
| "Ask about this"                  | Which saved number the founder pressed: its name, month and case                                                                                                                                                                                                                                                    |

If the number checker blocks a draft, the draft and the numbers it got wrong go back once for a rewrite. If Claude declines a question, Anthropic may retry it on another of its own models.

A question refused by our fixed rules (tax filing, moving money, another company's data) and a memory command ("remember that…", "forget…") are answered on our server. Neither is sent.

## ElevenLabs: when Nova speaks

| Sent                                          | When                                                |
| --------------------------------------------- | --------------------------------------------------- |
| An answer's first two sentences               | An answer arrives in the chat and the voice is on   |
| The whole answer                              | Someone presses **Listen** on it                    |
| Nova's greeting, with the person's first name | The app opens with Nova's intro and the voice is on |

- These lines can hold the company's figures and names, because the answer does. Only the words, the voice and its setting are sent, at most 600 characters at a time.
- The voice is on until the person mutes it. While muted, nothing is sent unless they press **Listen**.
- A line that matches one of our own recordings is played from our server, and a line already said is played from the server's memory. Neither is sent again.
- On the sample-company tour nothing is sent unless `NOVA_PRACTICE_VOICE=1`.

## Never sent to either

- Passwords, sign-in codes and sessions, and the QuickBooks and Stripe connection tokens. No tool returns them.
- Our own keys, other than each service's own key to sign in to it.
- The ids of the person, the company and the chat, the person's sign-in email, and their IP address.
- Another company's data. Every tool reads the asking company only, checked on the server ([how](../ai/tools.md#company-scope-s1112)).
- Whole tables, exports or files. A tool reads one question's worth at a time.

**Taken out before a question goes to Anthropic:** keys, tokens, card numbers, IBANs and "password: …" values, wherever they appear, and web addresses in words from the books ([rules](../ai/safety.md#no-secrets-in-prompts-s1172)). These are patterns, so an unusual secret could pass.

**Not taken out:** what the founder or the books say in ordinary words. A person's name or email address in a memo, a customer's name or a question goes with it.

## AI work that stays with us

| Step                                 | Where it runs                                                                                                                             |
| ------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Finding the memories that fit        | On our server, or in our own Supabase project's `fingerprint` function when `NOVA_FINGERPRINTER=gte-small`. No outside AI service sees it |
| Suggesting what is worth remembering | A small rule on our side, no model                                                                                                        |
| Checking every number in an answer   | On our server                                                                                                                             |

## Kept true by tests

- `packages/ai/src/model/sent.test.ts`: one question through every tool. The request to Anthropic holds the fields above and no other; no company id, chat id or pasted key.
- `apps/app/src/app/api/nova/voice/route.test.ts`: a spoken line sends its words, the voice and its setting, nothing about who asked.
- `apps/app/src/app/api/nova/ask/tools.test.ts`: every tool reads the asking company only.

A new field, tool or service changes this page in the same pull request.

## Still open

How long Anthropic and ElevenLabs keep what they are sent, and whether it may train their models, is set by their terms for our accounts. Those are confirmed by a person, not from the code, and this page makes no promise about them until then.
