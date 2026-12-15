# Dependencies: scanning and updates

Security sprint SEC1.E. Most real breaches come through a known flaw in a dependency, so known flaws are caught three ways:

| Guard                                      | Where                                     | What it does                                                                                        |
| ------------------------------------------ | ----------------------------------------- | --------------------------------------------------------------------------------------------------- |
| **CI audit**                               | `.github/workflows/ci.yml`, after Install | `pnpm audit --audit-level=high` fails the build on any high or critical advisory, in any dependency |
| **Dependabot version updates**             | `.github/dependabot.yml`                  | Weekly (Monday 06:00 IST) npm updates, minor and patch grouped; monthly GitHub Actions updates      |
| **Dependabot alerts and security updates** | Repo settings (switched on 15 Dec 2026)   | GitHub opens a pull request when a dependency in the lockfile has a published fix                   |

## When the audit fails

1. Read which package and which path (`pnpm audit`, `pnpm why <package>`).
2. If a direct dependency has a fixed version, update it.
3. If it comes through another package, add an override in `pnpm-workspace.yaml` (`overrides:`) to the fixed version, with a comment saying why. Then check that whatever uses it still works.
4. Only if no fix exists: say so in the pull request, with the advisory, why it can't reach users, and a date to look again. Don't switch the step off.

## Overrides in place (15 Dec 2026)

| Package       | Pinned to | Why                                                                                                |
| ------------- | --------- | -------------------------------------------------------------------------------------------------- |
| `cross-spawn` | `^7.1.2`  | Command and argument injection advisories, via `eslint` and Inngest's telemetry packages           |
| `tar`         | `^8.1.9`  | Path and resource advisories. Used only by `inngest-cli`'s installer to unpack its binary on Linux |
| `adm-zip`     | `^0.6.1`  | Zip parsing advisories. Used only by `inngest-cli`'s installer to unpack its binary on Windows     |

After the overrides, `pnpm audit` reports no high or critical advisory. Moderate and low findings are left to Dependabot's weekly updates.
