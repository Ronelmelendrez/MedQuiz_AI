# Runtime Validation Report

**Generated**: 2026-12-04T21:31:17+08:00  
**Target**: `C:\Users\ronel\medquiz-ai`

## Summary

| Step                           | Status          | Exit code | Details                                                                                                                              |
| ------------------------------ | --------------- | --------: | ------------------------------------------------------------------------------------------------------------------------------------ |
| Startup                        | PASS            |         0 | Existing Next.js server at `127.0.0.1:3000` served the desktop marketing page in Playwright. An initial direct HTTP probe timed out. |
| Unit tests                     | PASS            |         0 | `npm test`: 16 files, 58 tests passed.                                                                                               |
| Database lifecycle integration | PASS (fallback) |         0 | Three SQL scenarios, 46 assertions passed on disposable PostgreSQL 16.4 after applying the relevant migrations.                      |
| Browser E2E                    | FAIL            |         1 | `npm run test:e2e`: 1 passed, 3 failed in the pre-existing smoke suite; no authenticated ingestion flow was exercised.               |

**Overall**: FAIL — the database lifecycle checks passed, but the application-plus-Supabase upload flow remains unverified and the existing browser suite exits non-zero.

## Environment and deviations

- Node.js `v24.22.1`; Playwright `1.65.2`; Chromium installation succeeded.
- Docker was unavailable. `npm run supabase:start` exited 1 with: `docker: command not found (podman also not found)`.
- The configured Supabase endpoint is remote, so no lifecycle test sent requests or writes to it. Production remains unchanged.
- The database fallback used an isolated PostgreSQL 16.4 cluster and minimal local `auth`/`storage` stubs. The `vector` extension was unavailable, so only the disposable test schema substituted a text column for the embedding column; ingestion and approval RPCs were applied from the repository migrations.
- SQL tests ran against a temporary pgTAP-compatible assertion shim because pgTAP is not installed with the local PostgreSQL distribution. Run them with the normal Supabase pgTAP runner once local Supabase is available.
- Page review state was set by the disposable test database owner to exercise activation and approval invalidation. The user-facing page-review action/UI is not implemented, so this does not validate that application path.
- The disposable PostgreSQL cluster was stopped and removed after testing.

## Database lifecycle evidence

| Test file                                             | Assertions | Result |
| ----------------------------------------------------- | ---------: | ------ |
| `supabase/tests/material_ingestion_completion.sql`    |         13 | PASS   |
| `supabase/tests/material_ingestion_recovery.sql`      |         15 | PASS   |
| `supabase/tests/material_ingestion_approval_gate.sql` |         18 | PASS   |

Covered upload-job idempotency, job claiming, staged page/chunk persistence, completion remaining pending review, activation rejection before page approval, lease recovery and fencing, duplicate batch delivery, exactly one active chunk set, generation rejection before approval, approved-source question insertion, source snapshots, ownership rejection, and approval invalidation after correction.

## Browser failures

The existing smoke suite failed on selectors that do not match the rendered pages:

- `login page is accessible`: expected a `Login` heading on desktop and mobile.
- `marketing page has primary actions`: expected a visible `Log in` link in the mobile layout.

These unrelated smoke tests were left unchanged.

## Verdict

```yaml
environment:
  docker: UNAVAILABLE — docker CLI missing; Supabase reports Docker/Podman unavailable
  node: AVAILABLE — v24.22.1
  playwright: AVAILABLE — v1.65.2; Chromium installed
  infra-tier: FALLBACK(local PostgreSQL) — Docker-based Supabase could not start
  browser-tier: PRIMARY(Playwright) — existing browser suite attempted
startup: PASS — reused localhost app; marketing page loaded in Playwright
integration: PASS — exit_code: 0, passed: 46, failed: 0, skipped: 0; disposable PostgreSQL migration/RPC scenarios; Supabase auth/storage and vector-extension fidelity gaps noted above
e2e: FAIL — exit_code: 1, passed: 1, failed: 3; existing public smoke flows only; authenticated upload/extraction flow unverified
overall: FAIL — full application-plus-local-Supabase lifecycle has not been validated
```
