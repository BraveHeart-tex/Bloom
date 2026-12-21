# Two remote environments: dev doubles as staging

Status: accepted, 2026-12-21.

Bloom runs two remote environments, development (`bloom-dev`) and production (`bloom-prod`), each with its own Worker, D1 database, Access application and policy, and Firebase project. There is no separate preview/test environment. Experiments run locally in Cloudflare's local test environment; the remote development environment is the staging environment for real SQL, cron, Access and push behavior and for installed-iPhone testing.

To act as staging, remote development is deployed only by CI from `main`, as the same checked artifact that is then promoted to production. It never receives real health fixtures or production destinations.

## Considered options

- **Separate development, preview/test and production environments.** Rejected by the maintainer: with one developer and a few allowlisted users, preview duplicates what a CI-deployed dev environment already provides, and it can no more hold realistic health data than dev can.
- **Production only, with local testing.** Rejected: local emulation cannot exercise real Access sign-in, FCM delivery to an installed PWA, service-worker updates on an installed app or migrations on real D1. Those would first run in production against real accounts, and a broken service worker can strand installed copies.

## Consequences

- A long-lived experiment cannot sit on remote dev while a release candidate is staged there; such experiments stay local.
- Direct deploys from a developer machine to remote dev are not part of the delivery path.
- Restoring a preview environment means repeating the #13 provisioning steps for a third environment.
