# Data and safety notes

This document describes application behavior, not a hosted service's complete privacy policy.

- Local play stores guest progress, sounds, arrangements and preferences in the browser. Clearing site data or changing origins may lose access to them; save a private checkpoint first.
- Checkpoint files can contain a substantial portion of a guest's progress and compositions. Store them privately. Do not commit checkpoints or share them in issue reports.
- Guest mode does not require a Supabase account or send gameplay checkpoints to a configured database. Hosting providers can still process normal access and service logs.
- If online configuration is enabled, sign-in uses Supabase Auth. Cloud checkpoint operations are explicit; profiles and releases can be intentionally published. Publishing makes selected information accessible beyond the guest's device. Use unpublish controls and follow the service operator's deletion procedures.
- Online community mutes and reports are private from other ordinary players. Reports require an actual operator to review them. Reporting alone does not constitute automated moderation.
- Export and publish only material you own or are allowed to use. Never share someone else's personal information.
- Before a public account rollout, document the actual hosting, retention, deletion process, contact and moderation policies. This beta does not claim formal accessibility, compliance or security certification.
