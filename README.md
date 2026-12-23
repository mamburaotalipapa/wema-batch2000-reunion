# WEMA Batch 2000 Reunion Website

A lightweight HTML/CSS/JavaScript contribution portal with Firebase Firestore, Authentication, Storage and Cloud Functions.

## Included

- Public reunion homepage with live approved contribution totals, progress, contributor list and announcements.
- Contribution submission with pending status and optional JPG/PNG/WebP proof (max 5 MB).
- Treasurer dashboard with email/password sign-in, pending review, approve/reject, target and payment-instruction settings, and announcements.
- Firestore and Storage security rules.
- Callable Cloud Functions that require an admin custom claim.

## Before going live

This source is a complete application scaffold, but it is **not live until you create/configure a Firebase project and deploy it**. Do not publish real payment details until the treasurer confirms them. All collections start empty; no sample names or amounts are included.

### 1. Create Firebase project

1. Create a project at https://console.firebase.google.com/
2. Add a Web App and copy its config into `public/firebase-config.js`.
3. Enable **Authentication → Sign-in method → Anonymous** (for public contribution submissions).
4. Enable **Authentication → Sign-in method → Email/Password** (for treasurer).
5. Create the Firestore database.
6. Enable Firebase Storage.
7. Choose a billing plan that supports Cloud Functions (Blaze may be required). Check current Firebase pricing before enabling billing.

### 2. Install tools

Install Node.js 20+ and Firebase CLI:
```bash
npm install -g firebase-tools
firebase login
```

In this project folder:
```bash
cp .firebaserc.example .firebaserc
```
Edit `.firebaserc` and replace the project ID with your real Firebase project ID.

### 3. Configure and deploy

Paste your Firebase web config into `public/firebase-config.js`, then run:
```bash
firebase use YOUR_FIREBASE_PROJECT_ID
cd functions
npm install
cd ..
firebase deploy
```

### 4. Create the first treasurer account

1. In Firebase Console → Authentication, add the treasurer user with Email/Password.
2. Copy the user's UID.
3. From this project folder, install admin tooling in a secure local environment:
```bash
cd functions
npm install
```
4. Use the Firebase Admin SDK from a trusted environment with Application Default Credentials (never put service-account keys in the public website) to assign the custom claim:
```js
const { initializeApp, applicationDefault } = require("firebase-admin/app");
const { getAuth } = require("firebase-admin/auth");
initializeApp({ credential: applicationDefault(), projectId: "YOUR_FIREBASE_PROJECT_ID" });
getAuth().setCustomUserClaims("TREASURER_UID_HERE", { admin: true });
```
Run that snippet only from a trusted machine with appropriate project admin credentials. The treasurer must sign out and sign in again after the claim is set.

### 5. Initial settings

After the first admin signs in, use the dashboard to set the target and payment instructions. The public website reads these from `settings/public`.

## Security notes

- Public users authenticate anonymously before submitting.
- A submission can only be created as `pending`; the browser cannot approve itself.
- Only a user with the server-issued `admin: true` custom claim can read all submissions or change review status through Cloud Functions.
- Approved contribution entries are publicly readable; pending/rejected entries are not.
- Storage proof images are limited to the uploader and admins by Storage Rules.
- Never put service-account credentials in GitHub or in `public/`.
- Use a private GitHub repository during development. Firebase web config is not a server secret, but access must be protected by Firebase Security Rules and App Check/rate limiting before broad public launch.

## Important operational checklist

Before public launch, test on a separate test project:
- Submit a contribution without proof.
- Submit with a valid proof image.
- Verify pending items do not appear on public page.
- Approve and reject as treasurer.
- Confirm only approved amounts contribute to totals.
- Confirm non-admin accounts cannot open admin dashboard actions.
- Verify Storage and Firestore rules in Firebase Emulator / Rules Playground.
- Enable Firebase App Check and configure suitable abuse protection.
- Confirm privacy notice, data retention, treasurer contact, and consent for publicly displaying contributor names and amounts.

## Reunion year

The supplied context says the reunion is in **2007**. Confirm the intended event year before launch; the site hero currently uses the Batch 2000 identity and does not hardcode a reunion event date.
