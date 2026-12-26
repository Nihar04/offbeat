# Release checklist — 1.0.0-beta.1

Publish the portfolio repository first, then deploy the guest-first public beta.

## A. Local preflight

Extract this complete source snapshot into a **new folder**. Keep your working folder as a backup. Do not copy its `.git`, `.env.local`, `node_modules`, generated files or private checkpoints. Export a private checkpoint from your working game before switching origins.

In PowerShell in the new directory:

```powershell
node --version
npm.cmd ci
npm.cmd test
npm.cmd run build
npm.cmd run preview
npm.cmd audit
```

Use Node 24 if possible. Fix build/test failures and review dependency audit findings before publishing; do not use `npm audit fix --force` blindly.

- [ ] Guest start, resume, save and exit work after refresh.
- [ ] World, studio, club and relay transitions work, and real audio plays following user interaction.
- [ ] Journey, lab, passport, WAV export and local checkpoint backup/restore work.
- [ ] Effects, volume, motion, large text and touch settings work on desktop and mobile (real device if possible).
- [ ] No unexpected console errors, severe dependency findings or broken navigation.
- [ ] Guest mode is usable without account configuration.

## B. Public GitHub repository

1. Sign in to [GitHub's new repository page](https://github.com/new).
2. Name it **offbeat** (or choose an available name). Description: “An open-world music RPG where the city is your instrument.” Set visibility to Public.
3. Leave README, .gitignore and license initialization unchecked. These are included here.
4. In your new local directory, initialize the repository and inspect the staged files:

```powershell
git init -b main
git check-ignore .env.local OFFBEAT-checkpoint.json node_modules dist
git add -- .gitattributes .github docs public src supabase tests .env.example .gitignore .nvmrc audio-test.html studio-test.html index.html package.json package-lock.json tsconfig.json tsconfig.app.json tsconfig.node.json vite.config.ts vercel.json README.md LICENSE CHANGELOG.md CONTRIBUTING.md SECURITY.md THIRD_PARTY_NOTICES.md
git diff --cached --name-only
git diff --cached --check
git status --short
```

Review the staged source, including SQL, for secrets, personal data and material you cannot publish. Do not proceed if any are present.

```powershell
git commit -m "feat: prepare OFFBEAT 1.0 public beta"
$repoUrl = Read-Host "Paste the HTTPS URL from your new GitHub repository"
git remote add origin $repoUrl
git push -u origin main
```

If Git asks for author identity, configure your own name and preferred commit email (GitHub's noreply email is available in account settings). Complete Git authentication via the official sign-in flow; never paste a token in source or chat.

Check that Actions > OFFBEAT CI succeeds. Add the repository About description and relevant topics: `music-game`, `game-development`, `react`, `typescript`, `phaser`, `web-audio`, `supabase`. Set the social preview in Settings to `docs/media/offbeat-cover.png` if offered, enable private vulnerability reporting, and add genuine screenshots following the screenshot guide. Do not add a live URL until deployment is verified.

## C. Vercel guest-first deployment

Only after the repository and checks are ready:

1. Sign in at [Vercel](https://vercel.com/new), choose the GitHub repository via Import.
2. Set framework to Vite, repository root to ./, and Node.js to 24.x in the project's runtime settings. The supplied vercel.json uses `npm ci`, `npm run build` and output directory `dist`.
3. Leave environment variables **empty** for this guest-first release. Do not paste an existing .env.local into Vercel.
4. Deploy. Open the assigned HTTPS URL in a private browser session and run the preflight smoke checks again, also on mobile. The first production deployment may be publicly accessible; review your source and dependencies first.
5. A different origin means separate browser storage. Restore a private checkpoint if you want to transfer your local guest. Never upload a checkpoint to GitHub.

If a production build or smoke check fails, resolve it before announcing the URL. Account features remain disabled in guest mode; see [SUPABASE.md](SUPABASE.md) for the distinct online rollout.

## D. Announce only after verification

- [ ] CI, local production build, device smoke tests and guest-mode deployment are verified.
- [ ] Repository About and README contain the actual live URL; screenshot captures depict real verified gameplay.
- [ ] The GitHub release states that public account features are not configured for this hosted beta.
- [ ] Create the tag from the verified source commit, push it, and create a GitHub release marked Pre-release.

```powershell
git tag -a v1.0.0-beta.1 -m "OFFBEAT 1.0 public beta"
git push origin v1.0.0-beta.1
```

Check the generated production deployment and release links before sharing. Do not announce untested features as production-ready.

Official references: [GitHub import local code](https://docs.github.com/en/get-started/importing-your-projects-to-github/importing-source-code-to-github/adding-locally-hosted-code-to-github), [Vercel Vite deployment](https://vercel.com/docs/frameworks/frontend/vite), [Vercel Git deployment](https://vercel.com/docs/git).
