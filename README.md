# PocketPlan

> Based on [broke](https://github.com/nextwork-projects/broke) by NextWork (MIT licence), built as part of the NextWork project "Build a Rocket Money Clone". Renamed and published as PocketPlan.

See where your money goes, get a plan for it, and ask your own AI about it. Your bank data stays in your own database.

Next.js 15, Supabase and optional bank feeds. AI uses the app you already pay for, with no API keys.

## Run it on your computer

The easiest way. Needs [Node.js](https://nodejs.org) and [git](https://git-scm.com/downloads). On Mac or Linux:

```bash
curl -fsSL https://raw.githubusercontent.com/nagadharsai/pocketplan/main/install.sh | sh
```

This puts PocketPlan in `~/pocketplan` and opens a setup page. Paste in your keys there, one step at a time:

1. **Supabase** (free): your database and sign-in.
2. **Bank connection** (optional). Choose **Continue without bank keys** to import statements, or configure a supported provider. Plaid Sandbox uses fictional accounts.
3. **AI** (optional): PocketPlan finds Claude Code, Codex, Gemini CLI, opencode or a local model on your computer. Or connect OpenRouter in one click.

To start it again: open a new Terminal window and type `pocketplan`.

On Windows: `git clone https://github.com/nagadharsai/pocketplan`, then `npm run app` in that folder.

## Use statements without a bank connection

After Supabase and the database are ready, choose **Continue without bank keys**. Sign in, confirm your country and select **Import a bank statement**. Existing users can open **Accounts → Add account → Import a statement**.

1. Export posted transactions for one account. Choose a CSV, OFX, QFX, QIF or text PDF. Check the currency, date order and purchase signs in the preview. CSV exports with explicit pending status or pending flags skip those rows. Other layouts may lack a status field.
2. Choose the destination account. Confirming saves transaction details to the configured Supabase database. The original statement file is read in your browser.
3. When the next file arrives, select the same account. Matching import keys in that account are skipped. A new account, a changed description or a changed date can create duplicates. Review overlaps before mixing sources.

This path has no automatic bank feed. The app still needs Supabase. For a personal deployment, keep sign-ups closed after creating your account. Use a separate database and credentials for any shared deployment.

## Put it online

Use it from your phone, on a site only you own.

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fnagadharsai%2Fpocketplan&project-name=pocketplan&repository-name=pocketplan&env=NEXT_PUBLIC_SUPABASE_URL%2CNEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY%2CSUPABASE_SERVICE_ROLE_KEY%2CSUPABASE_DB_URL&envDescription=Your+Supabase+project+keys.+Only+your+copy+of+PocketPlan+sees+them.&envLink=https%3A%2F%2Fgithub.com%2Fnagadharsai%2Fpocketplan%23put-it-online)

1. Create a [Supabase](https://supabase.com/dashboard/new) project. [Plaid keys](https://dashboard.plaid.com/developers/keys) are optional when importing statements.
2. Press the button and paste them in. `SUPABASE_DB_URL` is under Supabase, Connect, Session pooler. PocketPlan creates its tables as it builds.
3. To enable Plaid later, add `PLAID_CLIENT_ID`, `PLAID_SECRET` and `PLAID_ENV` in Vercel and redeploy. Start with `sandbox`. Review provider approval and pricing before using real accounts.
4. Open your new site. It shows one step to do in Supabase before your first sign-in.
5. Sign in once, then turn off "Allow new users to sign up" under Authentication, Sign In / Providers, so nobody else can use your copy.

**AI on an online copy:** connect OpenRouter in one click. Or, to use your Claude or opencode plan, press **Connect my computer** on Connect your AI and run the command it gives you. Your AI login stays on your computer. AI answers while that command is running.

## Improve it

PocketPlan is yours to change. Open the folder and tell your AI app what you want:

```bash
cd ~/pocketplan && claude
```

`CLAUDE.md` tells it the privacy rules. Run `npm run dev` to see changes as they happen. On an online copy, `git push` publishes them.

**Get the latest PocketPlan:** it updates itself each time you start it (`pocketplan`, or the install command), as long as you haven't changed its code. With your own changes, run `npm run update`. To turn auto-update off, start it with `BROKE_NO_AUTO_UPDATE=1`. On an online copy there's nothing to install: in your GitHub repo open Actions, Update PocketPlan, Run workflow, and Vercel rebuilds your site. Your changes stay either way.

If you make something others would want, send a pull request.

## Banks

**Banks in other countries (all optional, keys on the Setup page):** Plaid (US, Canada), Akahu (New Zealand), Enable Banking (UK, Europe), Basiq (Australia), Belvo (Brazil). Each shows only for that country. Enable Banking, Basiq and Belvo are built from their public docs and tested against stand-ins, so test against the vendor's sandbox before relying on them. Anywhere else, people import a CSV, OFX, QIF or PDF statement.

In test mode, press **Use a test bank**, or pick any bank in Plaid Link with username `user_good` and password `pass_good`.

## How AI stays private

Every AI path goes through one gate. A cloud model gets a summary: rounded amounts, names replaced by tokens. Full detail goes only to a local model. You can turn AI off in Settings. Each answer runs with no way to change your data.

## Scripts

- `npm run migrate`: apply database changes now. They also apply on start.
- `node --env-file=.env --env-file-if-exists=.env.local scripts/e2e-sandbox.mjs`: throwaway user, test bank, every page, user deleted.
- `node src/lib/format.test.ts` and `node src/lib/llm/config.test.ts`: unit checks.

## Licence

MIT.
