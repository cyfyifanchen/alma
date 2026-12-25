# Alma × EverOS

What should Alma remember when you start a new chat with just “Morning.”?

This independent fork connects [yetone’s Alma](https://github.com/yetone/alma) to [EverOS](https://github.com/EverMind-AI/EverOS). Before a scheduled personal check-in, Alma can now look up a change of plans in a previous chat and check the relevant section of a project handbook.

[**60-second video**](https://github.com/cyfyifanchen/alma/releases/download/alma-everos-ep01/Alma-EverOS-EP01-16x9.mp4) · [**Interactive replay**](https://github.com/cyfyifanchen/alma/releases/download/alma-everos-ep01/Alma-EverOS-EP01.html) · [**中文说明**](integrations/everos/demo/Alma-EverOS-EP01-Guide.md) · [**Run it locally**](integrations/everos/README.md) · [**All downloads**](https://github.com/cyfyifanchen/alma/releases/tag/alma-everos-ep01)

[![At 9:30, the original check-in stayed quiet. The EverOS version asked whether to count only settled payments for the rescheduled 11 AM review.](integrations/everos/demo/preview.png)](integrations/everos/demo/)

**EP01** used one synthetic conversation history, four fresh SQLite profiles and the same local Qwen model. After the user cancelled the review, the next two check-ins stayed quiet. [Inspect the prompts, outputs and limits of this comparison](integrations/everos/demo/).

Cross-chat memory is opt-in. You can edit Markdown, search a local SQLite and LanceDB store, review revisions with Reflection and attach a workspace knowledge base. The [setup guide](integrations/everos/README.md) covers data storage, deletion and how to reproduce the experiment.

## About upstream Alma

The apps and downloads below are maintained by the upstream project. This fork is available as source code.

Alma is an AI agent harness and the GUI client for [herdr](https://herdr.dev)
on macOS, Windows, Linux, iPhone and Android. It shows every Claude Code, Codex
and pi agent as a chat, tells you which one needs you, and lets you answer from
your desk or your phone. It also has its own agent with every major model
provider, skills, MCP, a built-in browser and local memory.

Downloads and docs: [alma.now](https://alma.now)

## Repository layout

| Path | What it is |
| --- | --- |
| `desktop-native/` | The desktop app: Go + [Mygo](https://github.com/egoist/mygo) (vendored and patched in `third_party/mygo`), native windows on macOS, Windows and Linux |
| `electron/` | `alma-server`, the headless Node.js backend the desktop app runs as a sidecar: REST + WebSocket API, SQLite (Drizzle), AI SDK providers, channels, relay and push |
| `server-go/` | The Go port of `alma-server`; it owns the port and runs the Node server as a child for what is not ported yet |
| `ios-native/` | iOS / iPadOS app (Swift 6, SwiftUI) |
| `android-native/` | Android app (Kotlin, Jetpack Compose) |
| `relay-server/` | Deployment of the end-to-end encrypted relay that connects phones to a desktop |
| `shared/` | Contracts the backend and the clients share: locales, the thread ledger spec, relay E2E, API types, themes |
| `website/` | alma.now and its docs |
| `postmortem/` | Incident write-ups. Read the related ones before changing an area |

## Building

Requirements: Go (version in `desktop-native/go.mod`), Node.js 22+, pnpm 10.

```sh
pnpm install
pnpm build:server              # bin/server.mjs, the alma-server bundle
cd desktop-native && go run .  # the desktop app; it starts alma-server on 23001+
```

Packaging: `desktop-native/scripts/package.sh` (see `desktop-native/PACKAGING.md`).

Mobile:

```sh
cd ios-native && xcodegen generate && open Alma.xcodeproj
cd android-native && ./gradlew :app:assembleDebug
```

## Tests

```sh
cd desktop-native && go test ./...   # desktop
cd server-go && go test ./...        # Go server
pnpm exec vitest run                 # Node server and shared TypeScript
pnpm typecheck
cd android-native && ./gradlew :app:testDebugUnitTest
```

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Report security issues privately as described in [SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE). Bundled third-party code keeps its own license: see `desktop-native/THIRD_PARTY_NOTICES.md` and the `LICENSE` files next to vendored code.
