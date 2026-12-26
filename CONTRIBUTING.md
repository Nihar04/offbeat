# Contributing

Thanks for exploring OFFBEAT. Use a focused branch and keep changes small and testable.

1. Install Node 24 and run `npm ci`.
2. Run `npm run dev` in guest mode.
3. Add regression tests where practical; run `npm test` and `npm run build`.
4. Playtest affected scenes, audio and touch/keyboard input. Describe what was actually tested in the PR.
5. Keep dependencies locked, preserve guest ownership and validate checkpoint compatibility. Changes to database policies need a multi-account review.
6. Never commit real environment files, private exports, user data or unlicensed assets.

By submitting a contribution, you agree that your contribution is licensed under the repository's MIT License and that you have the right to contribute it.
