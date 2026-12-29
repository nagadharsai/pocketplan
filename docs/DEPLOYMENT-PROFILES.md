# Deployment profiles

One PocketPlan codebase runs three ways. The server picks the profile from its own environment, in `src/lib/profile.ts`.

| Profile | Where | Who gets in | Setup page | Sign-ups |
| --- | --- | --- | --- | --- |
| `local` (default) | Your own computer | Anyone signed in to your Supabase project | Yes, on localhost | As your Supabase project allows |
| `public` | A hosted copy for many people | Anyone signed in. Each person has an isolated, empty workspace | No | On |
| `personal` | A hosted copy for one person | Only the user whose id is `POCKETPLAN_OWNER_ID` | No | Off |

## Rules

- **It fails closed.** A hosted copy with no profile, an unknown profile, `local` on a host, `public` with an owner id, or `personal` without a valid owner id serves a "not configured" page and nothing else.
- **Ownership comes from the verified session only.** The middleware compares the signed-in user's verified id (the JWT `sub`) with `POCKETPLAN_OWNER_ID`. A display name, an email typed into a form or anything the browser sends never counts. A valid session for anyone else is signed out on every page and API call. Token routes (the AI helper and agent) check the same rule.
- **Setup and the dev login exist only in `local`.** On `public` and `personal`, `/setup`, `/api/setup/*` and `/auth/dev` return 404.
- **Workspaces are isolated by the database.** Every table has row-level security, and pages also filter by the signed-in user's id. A `public` copy starts empty for each new person. There is no sample owner, no preloaded data and no master account.

## Public and personal never share anything

Use a **separate Supabase project for each copy**. That gives each one its own sign-ins, database, storage, email settings and redirect allowlist. Supabase names its session cookies after the project, so the cookies of two copies never mix. Put each copy on its own domain, never as a path on the other's host. Separate git branches alone don't separate data.

For each copy, set in Supabase: Authentication, URL Configuration, **Site URL** and **Redirect URLs** to that copy's own address only.

For the `personal` copy also turn off **Allow new users to sign up** (Authentication, Sign In / Providers). PocketPlan asks Supabase not to create accounts from its sign-in form, and turns away anyone who isn't the owner. Turning sign-ups off stops accounts from being created at all.

## Before a release

Neither profile has been deployed from this repository. Before you put one online, test it in a staging copy: sign-in, two test users kept apart, a non-owner turned away on `personal`, statement imports and recovery, and rollback.
