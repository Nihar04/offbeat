# Architecture

OFFBEAT is a browser-first music game. React owns the interface and Phaser owns the interactive world. Typed events connect position, scene transitions, dialogue and actions to the UI; stores retain guest-owned progress outside scene lifetimes.

```mermaid
flowchart TD
  UI[React menus and HUD] <--> W[Phaser scenes and world events]
  UI <--> S[Zustand guest stores]
  W <--> S
  UI --> A[Web Audio / studio transport]
  S --> L[Browser local storage]
  S --> C[Validated checkpoint]
  C --> F[Private JSON file]
  C -->|Explicit action, signed in| B[Private cloud checkpoint]
  S -->|Explicit publish| P[Public profile or release projection]
  B --> DB[(Optional Supabase)]
  P --> DB
```

## Boundaries

- **Guest ownership:** mission records, captured sounds and compositions remain associated with the active guest. A new game can replace the previous guest.
- **Audio:** sound capture and arrangements use the procedural sound engine and user-controlled sequencer. Studio playback, performance timing and volume control are separate concerns. WAV export renders the selected arrangement.
- **Persistence:** file and cloud checkpoints use validation and recovery journaling. Keep a backup before a destructive restore. Browser-local settings are separate from gameplay.
- **Online:** configuration is optional. Online features use browser-public credentials and authenticated database operations. Public profiles and releases are explicit projections, not public copies of complete local saves. Do not relax row-level security to fix a client error.
- **Performance:** world and network views load lazily; stationary position events are deduplicated. Low effects and reduced motion limit some visual work without changing mission logic or performance scoring.
- **Routes:** the entry page and optional views use query parameters (for example, `?journey=1`, `?lab=1`, `?artists=1`). The Vercel configuration serves the Vite entry point at the site root.

## Verification

The Node tests exercise isolated state and event behavior without loading Phaser or an audio device. The production build checks TypeScript and the bundle. Neither replaces playtesting or a multi-account security review.
