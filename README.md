![OFFBEAT — The world is your instrument. Original promotional cover art.](docs/media/offbeat-cover.png)

# OFFBEAT

**An open-world music RPG where the city is your instrument.**
[**Play OFFBEAT — Live Demo**](https://offbeat-psi.vercel.app/)
Explore a neon city, discover its hidden sounds, build a personal sound library and turn your discoveries into playable music. Your journey moves from exploration to creation to performance — with a Sonic Passport that reflects the way you play.

![Release](https://img.shields.io/badge/release-1.0.0--beta.1-c6ff48?labelColor=171721)
![License](https://img.shields.io/badge/license-MIT-c6ff48?labelColor=171721)
![TypeScript](https://img.shields.io/badge/TypeScript-React%20%2B%20Phaser-3178c6?labelColor=171721)

**Public beta candidate · Browser game · Guest-first local play**

## Find your frequency

| Space                        | Experience                                                                           |
| ---------------------------- | ------------------------------------------------------------------------------------ |
| **Genesis**                  | Explore the city, meet citizens, hunt frequency fragments and unlock sounds.         |
| **SoundVault**               | Collect, audition and shape discovered sounds.                                       |
| **The Crib**                 | Arrange loops in the studio, control the mix and save compositions.                  |
| **The Club**                 | Prepare and perform a set, earn performance feedback and advance the night mission.  |
| **The Relay**                | Explore the relay space and complete its signal mission.                             |
| **Creative Challenge Lab**   | Test existing arrangements against creative constraints and rotating daily briefs.   |
| **Journey & Sonic Passport** | Follow objectives, see your musical identity and export a shareable passport or WAV. |

Guest play saves in the browser. A separate, optional Supabase integration supports email sign-in, explicit cloud checkpoints, artist profiles, follows, public releases, favorites, mutes and reports. The initial hosted beta is intended to use guest mode; enabling online services requires the additional checks in [the Supabase guide](docs/SUPABASE.md).

## Quick start

Requires Node.js **24 recommended** (minimum 22.12) and npm.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. Start a guest adventure. No account, API credentials or external music catalog is necessary. A browser interaction is needed to unlock audio playback.

Use the in-game controls, tooltips and Journey & Field Guide to learn movement, interactions and objectives. Settings includes game volume, reduced motion, lower effects, larger UI text and persistent touch controls. Progress is local to the current browser origin; use the checkpoint feature to back up and transfer it.

### Verify a change

```sh
npm test
npm run build
npm run preview
```

The automated tests cover preference normalization and storage, motion subscriptions, area position event deduplication and input gating. CI installs the locked dependencies and runs the tests and production build. Gameplay, actual audio, mobile input and production account flows still require manual browser checks.

## Under the hood

| Layer           | Technology                                                                 |
| --------------- | -------------------------------------------------------------------------- |
| Interface       | React, TypeScript, Lucide                                                  |
| World           | Phaser 3                                                                   |
| Sound           | Web Audio, Tone.js, procedural voices, sequencer and offline WAV rendering |
| State           | Zustand, browser local storage                                             |
| Optional online | Supabase Auth and Postgres, row-level security and scoped RPCs             |
| Build           | Vite, npm, GitHub Actions                                                  |

```text
src/
  audio/         Sound synthesis, playback, timing and export
  game/          Scenes, world events, progression and missions
  components/    Game HUD, studio, identity and account UI
  pages/         Entry, world and optional networks
  stores/        Local progression, SoundVault and projects
  online/        Checkpoints, public projections and Supabase API
  preferences/   Local experience settings
supabase/        Ordered database setup scripts
tests/           Dependency-free regression tests
docs/            Architecture, launch and online setup
```

Read the [architecture](docs/ARCHITECTURE.md), [launch checklist](docs/LAUNCH.md), [data and safety notes](docs/DATA-AND-SAFETY.md) and [changelog](CHANGELOG.md). The artwork above is original cover art, not a gameplay screenshot. See the [screenshot checklist](docs/screenshots/README.md) for real captures to add after verification.

## Contributing and license

OFFBEAT is a project by **Nihar Yeole**. See [CONTRIBUTING.md](CONTRIBUTING.md) for the development workflow and [SECURITY.md](SECURITY.md) for responsible vulnerability reporting.

Original project source is released under the [MIT License](LICENSE). Third-party packages retain their own licenses; see [third-party notices](THIRD_PARTY_NOTICES.md). Only publish sounds, artwork and compositions you have the rights to use.
