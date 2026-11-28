# Gate Test maintenance and WAAFELSS review

Updated: 2026-11-28

This is the ongoing pre-production iOS app test site. Synchronize reviewed runtime files from the production workspace before each new test batch. The workspace maintenance script is `iOS App/Docs/Testing/sync-gate-test.py`; run it with `--target` pointing to this verified checkout. It verifies the repository remote/domain and never copies Worker, install, CNAME, Git metadata, or management files. Review a clean/current branch before running it. It does not delete extra files or commit/push anything.

## Current differences from production source

- The app has a separate asset key: `asset-20261128-gate-test-waafelss-2` (including CPR's shared module key).
- `ambulance/app_config_data.js` overlays only the `waafelss` entry in memory for the test hostname/local test server. It enables the shared WAAFELSS API at content/schema 0.1 without changing production App Config or caching a modified config. Other configuration still comes from the production API.
- CPD retains the same-origin review helper and host selection. The production CPD module uses the shared API.
- The owner deployed the updated test edge Worker and reporting secret on 2026-11-28. The app now reports its loaded version once per installation/release, using the same contract as production. It still contacts the shared live Access Gate; test registration/check-ins are real and are not an isolated fake-user environment.
- The current test install page/profile/logo have unique local edits retained uncommitted and excluded from publication. The published profile still points to production. Keep the user's existing installed test Web Clip. Do not publish or replace install assets without reviewing that behavior separately.

Never bulk-copy the test tree back into production. Promote only approved runtime changes and exclude the test config overlay, asset key, CPD fixture/host selection, and reporting suppression. The workspace is the production source of truth.

## Checkout reconciliation

The old local checkout was 17 commits behind. All 32 changed/untracked files were copied and SHA-256 verified in the user's external private iOS Gate Test archive before fast-forwarding. Unique AGENTS/install page/profile/logo edits were restored locally; the Worker and CNAME were preserved. Do not treat those local changes as part of the current runtime publication.

## Device WAAFELSS checks

Open the existing test Web Clip, refresh, and inspect Admin diagnostics for the test asset key and `helpers.waafelss`: configured true/enabled, version/schema 0.1, source remote on first fetch or cache afterward. Production App Config is unchanged. If the helper download fails, the last valid cache or packaged reviewed payload is used.

Check standalone, AP/CCP Pediatrics, and CPR; Months/Years; age zero and limits; measured-weight Pediatrics; SGA at 5, 10–12, and 25 kg; ETT below/at eight years; missing-age results; Dextrose maximum; and CCP age 14 energy `196 J → 294 J → 360 J → 360 J`. Confirm ETT replaces Chest Wall Decompression, note readability, portrait/landscape, Back, and both themes. CPR timer behavior is outside this update.

Local JavaScript syntax, shared calculation/cache tests, Chromium interaction checks for all three views, test config overlay/remote loading/Admin diagnostics passed before publication. Real iPhone and live Worker behavior remain user checks.
