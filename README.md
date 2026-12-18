# Client dashboard

Private, per-client dashboard. Each client gets their own link: `https://YOUR-SITE.netlify.app/c/<slug>`.
It reads from your Notion Client directory and Check-ins database. Try the layout first at `/c/demo`.

## One-off setup (about 10 minutes)

1. **Notion integration.** Go to notion.so/profile/integrations, create an internal integration, and copy the secret.
2. **Share the databases.** Open the Client directory page in Notion, click ... > Connections, and add your integration. The Check-ins and Player card tests databases sit under the same page, so they are covered too.
3. **Deploy through GitHub (not Netlify Drop).** The dashboard needs a Netlify Function to read Notion, and drag-and-drop deploys don't reliably set those up. Create a private GitHub repo, upload the contents of this folder (keep the `public` and `netlify` folders as they are), then in Netlify choose Add new project > Import an existing project > GitHub and pick the repo. No build settings needed: `netlify.toml` handles it.
4. **Add the token.** Netlify > Site configuration > Environment variables > add `NOTION_TOKEN`. Then redeploy (Deploys > Trigger deploy).
   The database IDs are already built in. Override them with `CLIENTS_DB_ID`, `CHECKINS_DB_ID` and `TESTS_DB_ID` only if you ever move or rebuild the databases.
5. **Brand.** In `public/index.html`, edit the `BRAND THEME` block at the top (colours, fonts) and the `BRAND` name in the script.

## Per client

1. In their Client directory row, fill in: Long-term goal, In-season goal, Current phase (Ground week / Calibration / Prime / Perform / Unload), Current block (the circle on the road map, e.g. Sharpen), Programme week, Daily calories/protein/carbs/fat, Water target, Programme end.
2. Make a random slug (e.g. 20+ random letters and numbers) and paste it into **Dashboard slug**. Link = `/c/<slug>`. Clear the slug to switch the dashboard off.
3. Each week, add a row in **Check-ins**, link the Client, fill in the client-facing fields, and tick **Show on dashboard** only when you're happy with it. Drafts never show.

## Player card

- Add a row in **Player card tests** for each test day (Baseline, then each retest), linked to the client. Super 6 = lifestyle audit scores, Performance = their own ratings, all 0-100. Up to 3 key metrics, named the same each time so they show before → after.
- OVR is the average of every score on that test. The first test is "before", the selected test is "gained".
- Photo, shirt number and height go on the client's profile. No photo = their initials.
- The card only appears once they have at least one test.

## What clients can and can't see

Returned: name, age (not DOB), height, shirt number, photo, player card tests, position, phase, week, goals, targets, and check-ins you've ticked as shown.
Never returned: email, phone, address, DOB, fees, payment info, red flags, Coach notes (private), or any other client.
Clients with Status other than Live return "not recognised".
