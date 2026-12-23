# Dependencies: scanning and updates

Security sprint SEC1.E. Most real breaches come through a known flaw in a dependency, so known flaws are caught three ways:

| Guard                                      | Where                                     | What it does                                                                                                                                                   |
| ------------------------------------------ | ----------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **CI audit**                               | `.github/workflows/ci.yml`, after Install | `pnpm audit:deps` (`scripts/ci/audit.mjs`) fails the build on any high or critical advisory, in any dependency, except an exact path on its dated allowed list |
| **Dependabot version updates**             | `.github/dependabot.yml`                  | Weekly (Monday 06:00 IST) npm updates, minor and patch grouped; monthly GitHub Actions updates                                                                 |
| **Dependabot alerts and security updates** | Repo settings (switched on 15 Dec 2026)   | GitHub opens a pull request when a dependency in the lockfile has a published fix                                                                              |

## When the audit fails

1. Read which package and which path (`pnpm audit`, `pnpm why <package>`).
2. If a direct dependency has a fixed version, update it.
3. If it comes through another package, add an override in `pnpm-workspace.yaml` (`overrides:`) to the fixed version, with a comment saying why. Then check that whatever uses it still works.
4. Only if no fix works: add the exact path to `ALLOWED` in `scripts/ci/audit.mjs`, with why it can't reach users and a review date at most two months away. The same package through any other path still fails, and the entry fails CI once its date passes. Don't switch the step off.

## Overrides in place (23 Dec 2026)

| Package       | Pinned to | Why                                                                                                                                                                 |
| ------------- | --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `cross-spawn` | `^7.1.2`  | Command and argument injection advisories, via `eslint` and Inngest's telemetry packages                                                                            |
| `tar`         | `^7.5.24` | The fix inside tar 7. Used only by `inngest-cli`'s installer to unpack its binary on Linux (tar 8 breaks that installer)                                            |
| `adm-zip`     | `^0.6.1`  | Zip parsing advisories. Used only by `inngest-cli`'s installer to unpack its binary on Windows                                                                      |
| `domutils`    | `^4.1.2`  | Added 23 Dec 2026: two slowness advisories on large untrusted HTML or feeds, via react-email's plain-text versions. All six emails render the same before and after |

## Allowed paths (15 Dec 2026)

| Path                | Until       | Why                                                                                                                                                         |
| ------------------- | ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `inngest-cli > tar` | 31 Jan 2027 | The installer of a dev tool, never shipped, unpacking Inngest's own release. The remaining tar advisories are fixed only in tar 8, which breaks it on Linux |

Everything else: no high or critical advisory. Moderate and low findings are left to Dependabot's weekly updates.
