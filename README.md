# ForestShield • Frontend v2

A local, single-office course demonstration built with Nuxt 3, Vue 3, Pinia and Leaflet. Use fictional data. This edition uses browser storage and demo accounts. Anyone with access to the browser can switch accounts or inspect stored records. Live authentication, server authorization and model inference require backend integration.

## Start locally

Install Node.js 24 LTS and npm. Extract the archive and open a terminal inside ForestShield-v2, beside package.json. Run each command in order.

```sh
npm ci
npm run dev
```

Open the local URL printed by Nuxt (usually http://localhost:3000). Use the same browser profile, host and port for every role. Sign out in the navigation to switch accounts. Stop the server with Ctrl+C. Run npm run dev again to restart. A database and provider key are unnecessary.

## Sign in and backend integration

Use Demo account details on the sign-in page for the seeded emails. Each demo account uses `ForestShieldDemo1!`. This is a public fixture password for the browser prototype. The application currently checks it locally. Replace the submit handler in `components/SignIn.vue` with the team's API login when the shared session and incident API contract is ready.

## Walk through a case

1. Sign in with reporter@demo.local, then Submit incident. Skip the photo to try manual review. Select Waste dumping, enter a title, observation and material, then a barangay and pin. Try 8.9475, 125.5408 with the default settings. Confirm the pin and submit. Keep the reference shown in My reports.
2. Sign out and sign in with admin@demo.local. Open the report in Review queue. Try requesting a correction using an editable suggested message. Return as the reporter to correct the same record. As coordinator, accept the report for investigation.
3. Open Assignment queue, select the case, check the officer and instructions, and set the visit and deadline.
4. Sign in with field@demo.local. Open the assignment, accept it and start investigation. Leave the form after entering an answer. Reopen the assignment to resume at the saved step. Drafts belong to this browser, officer, assignment and visit. If storage fills, save smaller photos before leaving.
5. Follow-up sends scheduling back to Assignment queue. After scheduling, the officer can resume. Unsafe or blocked access, referral, condition not observed and resolved visits go to Disposition queue. Resolution requires inspection and resolution photos. Only the coordinator can close with a disposition and reason.
6. Administrator can create demo accounts and edit the pilot coverage center and radius. New demo accounts sign in with the email entered during provisioning and the shared fixture password.

## Screening and configuration

The local rules demonstrate routing. Enter Unknown for a category answer to trigger correction. For automatic acceptance, use a specific observation, a clear answer, a small photo and a unique location inside the service area. Acceptance means ready for investigation. Missing photos, selected uncertainty phrases, locations within 200 m of the service perimeter or outside coverage, and possible duplicates go to review. Duplicate checks use open reports in the same category within 100 m and seven days.

The initial 15 km circle is synthetic. To change initial settings, copy .env.example to .env before first launch. Saved coverage overrides initial settings. Set NUXT_PUBLIC_SCREENING_AVAILABLE=false and restart dev to demonstrate fallback. This standalone build has no live provider, account verification, rate enforcement or official boundary dataset. Use a new browser profile for a fresh demo.

Map tiles need internet. Manual coordinates work without tiles. Opening Google Maps sends the selected coordinates there. Report text drafts require manual saving and omit photos. Visit drafts save automatically. Browser storage limits apply across all records.

## Checks

Run these from the project folder. Stop the development server first.

```sh
node --test tests/field.test.js tests/workflow.test.js
npm run build
npm run preview
```

Expect nine passing tests, a completed production build and a local preview URL.
