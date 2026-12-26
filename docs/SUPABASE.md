# Optional online setup

Guest mode works without Supabase. For the first public beta, leave the Vercel Supabase environment variables unset. The account, social and community code remains available in this repository.

## 1. Configure a separate, fresh project

For a new database only, open Supabase SQL Editor and execute the complete contents of these files **in order**, checking each succeeds before the next:

1. [offbeat-checkpoints.sql](../supabase/offbeat-checkpoints.sql)
2. [offbeat-social.sql](../supabase/offbeat-social.sql)
3. [offbeat-releases.sql](../supabase/offbeat-releases.sql)
4. [offbeat-community.sql](../supabase/offbeat-community.sql)

The last script adds community controls, including directory filtering; do not run the older scripts afterward. Do not blindly rerun these scripts on an existing populated database — back it up, compare the deployed schema and review changes first. Never disable RLS or expose a service-role credential in the browser.

## 2. Configure a local client

Copy `.env.example` to `.env.local` and fill in the project HTTPS URL and browser-public publishable key (or legacy anon key). For example:

```dotenv
VITE_OFFBEAT_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
VITE_OFFBEAT_SUPABASE_PUBLISHABLE_KEY=YOUR_BROWSER_PUBLIC_KEY
```

Restart Vite. All VITE-prefixed values are available to the browser, so never use a secret or service-role key. Keep local configuration out of Git.

## 3. Authentication and deployment

Use Authentication > URL Configuration in the dashboard. Set Site URL to the verified production origin when deploying online. Add the exact local URLs you use (e.g. `http://localhost:5173/` or `http://127.0.0.1:5173/`) and your actual production callback origin to Redirect URLs. Avoid broad wildcards. Update both the Vercel project variables and Supabase settings before a new production deployment.

The built-in Supabase email delivery service is restricted to authorized team addresses. Testing local sign-in is not evidence that public account sign-in works. Configure an appropriate production SMTP provider before enabling public accounts, verify login links and delivery with non-team test users, and retain working sign-out and local guest access. No template editing is necessary for guest mode.

## 4. Required online acceptance checks

- [ ] Sign in with two different non-team accounts via the actual deployed site; sign out and reload.
- [ ] Each account can access only its own checkpoint and private controls.
- [ ] Explicit upload, download, restore and delete work with the correct owner, and local file backups still work.
- [ ] Public artist profiles and releases expose only intended fields; unpublish and delete remove access as expected.
- [ ] Two accounts verify follows, favorites, mutes and reporting; a guest cannot write protected data.
- [ ] Check authorization directly against API/RPC access, not only by hiding UI elements.
- [ ] Set up report review, operational ownership, database backups and appropriate user-facing privacy information before enabling online services publicly.

Official references: [Supabase email delivery](https://supabase.com/docs/guides/auth/auth-smtp), [redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls), [API keys](https://supabase.com/docs/guides/api/api-keys), [Vite environment variables](https://vite.dev/guide/env-and-mode).
