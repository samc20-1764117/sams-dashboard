# Sam’s Dashboard: Today widget (development candidate)

Use on the development deployment first. It is not yet installed on an iPhone.

1. Review and apply the SQL migration in the dashboard's **development** Supabase project. If the dev and production dashboards share a database, use a separate staging database to validate the change first. Do not run this against production just to test.
2. Deploy the patch to the dashboard dev branch. Open Overview (or mobile Today), verify the list, and use **iPhone widget → Generate setup code**. The same browser-produced list is used for the feed, including the existing recurrence, overrides and ordering logic.
3. Install Scriptable on the iPhone. Create a script named **Today**, paste the contents of Today.js, and run it once. Paste the setup code into Scriptable, never into chat or GitHub. Add a medium Scriptable Home Screen widget and choose Today. In dev, set HOME to the known dev mobile Today URL in the script before testing the tap.
4. Confirm the widget's progress matches the dashboard, change a synthetic dev task, verify RPC output then wait for iOS to refresh, and verify the old code fails after disconnect. Check next-day behavior and two account isolation before production.

## Privacy and refresh behavior

Pairing is opt-in. The feed contains today's date, progress and up to seven unfinished task titles and category colors, not full tasks, notes, dashboard credentials, or other tables. A randomly generated read-only token is stored in the iPhone's Keychain; the database stores only its hash. Anonymous callers cannot list rows, change tasks, or read a feed without the token. Re-pairing replaces the token; disconnect deletes the snapshot and invalidates the old code. Pressing Home Screen may still show the last cached widget until the next iOS refresh; remove the iPhone widget if you want it immediately hidden. This only syncs after the dashboard renders Today, including after edits from an active Today view. The widget rejects prior-day snapshots; on a new day, open the dashboard to populate the new Today list. iOS controls actual refresh timing. This is not an always-running scheduler or a second calendar.
