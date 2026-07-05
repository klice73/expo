# CLAUDE.md

Guidance for AI assistants working in the **Expo** monorepo. Read this before making changes.

## What this repository is

This is the main [Expo](https://expo.dev) monorepo — the Expo SDK, the Expo CLI,
config plugins, native modules (iOS/Android/web), the documentation site, and the
example/testing apps. It is a large Yarn (Classic, v1) workspaces monorepo mixing
TypeScript/JavaScript, native Swift/Objective-C (iOS), Kotlin/Java (Android), Ruby
(fastlane/CocoaPods), and shell tooling.

- Package manager: **Yarn 1 (Classic)** — the repo uses `workspaces`. Do not use npm to install.
- Node: pinned to **22.14.0** via Volta (see root `package.json` `volta` field).
- The environment uses **direnv** (`.envrc`) to add `bin/` to `PATH`, set `EXPO_ROOT_DIR`,
  export `EXPO_USE_SOURCE=1` (compile Expo modules from source), and install git hooks.
- Native development is **not supported on Windows** (WSL required) and the full setup
  targets macOS. Docs/JS-only work is cross-platform.

## Repository layout

| Path | Contents |
|------|----------|
| `packages/` | ~110 SDK packages. Each `expo-*` is a native module or JS library. |
| `packages/@expo/*` | Scoped tooling packages: `cli`, `config`, `config-plugins`, `config-types`, `prebuild-config`, `metro-config`, `metro-runtime`, `dev-server`, `json-file`, `image-utils`, `package-manager`, `fingerprint`, `plist`, `pkcs12`, `schemer`, `server`, `osascript`, `env`, `dom-webview`. |
| `packages/expo` | The umbrella `expo` package (the SDK entry point + bundled `expo` CLI shim). |
| `packages/expo-module-scripts` | Shared build/test/lint tooling (`expo-module` CLI) used by every package: TypeScript, Babel, Jest, ESLint configs. |
| `apps/` | Example and test apps (see below). |
| `docs/` | The documentation website (Next.js), served at docs.expo.dev. |
| `tools/` | The **`et`** (expotools) CLI — repo automation written in TypeScript. |
| `guides/` | Contributor guides and style guides (Markdown). |
| `templates/` | `create-expo-app` project templates. |
| `react-native-lab/react-native` | Expo's **fork of react-native** (git submodule). Minimal divergence from upstream. |
| `scripts/` | Setup and CI shell scripts (`download-dependencies.sh`, `setup-react-android.sh`, git hooks). |
| `bin/` | Shell entry points added to `PATH` by direnv: `et`→expotools, `fastlane`, `pod`, `lock`/`unlock`. |
| `fastlane/` | iOS/Android release automation (Ruby). |
| `.github/workflows/` | ~46 CI workflows (native tests, CLI, docs, expotools, releases). |
| `patches/` | `patch-package` patches applied on `postinstall`. |

### Key apps in `apps/`

- **`bare-expo`** — the primary SDK development sandbox. A bare React Native app that links
  all SDK packages and runs `test-suite` + `native-component-list`. **Use this for native SDK work.**
- **`test-suite`** — Expo app that acts as an E2E test runner (Jasmine-based) on device/simulator.
- **`native-component-list`** — manual smoke-test / demo app for SDK components and APIs.
- **`expo-go`** — the Expo Go client (hard to set up; requires API tokens — avoid unless necessary).
- **`router-e2e`**, **`native-tests`**, **`sandbox`**, **`common`** — additional test/support apps.

## Anatomy of an SDK package (e.g. `packages/expo-constants`)

```
expo-constants/
  src/                     # TypeScript source — EDIT HERE
    Foo.ts                 # main module
    Foo.types.ts           # shared types
    Foo.web.ts             # platform variant (.web/.ios/.android/.native)
    __tests__/             # unit tests (*-test.ts / *-test.tsx)
  build/                   # COMPILED output — committed to the repo (see below)
  android/                 # Kotlin/Java native module
  ios/                     # Swift/Obj-C native module
  expo-module.config.json  # declares platforms + native module class names
  package.json             # uses expo-module-scripts (build/lint/test/prepare)
  CHANGELOG.md             # per-package changelog — UPDATE for user-facing changes
```

- Packages build with `expo-module build` (a wrapper around SWC/tsc) via `yarn build`.
- **`build/` output is committed** intentionally, so all contributors run identical code
  without rebuilding on every checkout. Regenerate it with `yarn build` before committing
  changes to a package's `src/`.
- Platform-specific files use extensions: `.ios.ts`, `.android.ts`, `.native.ts`, `.web.ts`.
- Native module wiring is declared in `expo-module.config.json` (`platforms`, `apple.modules`,
  `android.modules`).

## Common workflows & commands

### Setup

```sh
yarn install                 # install workspace deps (also runs postinstall: build @expo/cli, patch-package, validate deps)
npm run setup:docs           # download deps for docs-only work
npm run setup:native         # submodules + RN + Android NDK + yarn install (native work)
```

### Working on an SDK package

```sh
cd packages/expo-constants
yarn build                   # TypeScript build in watch mode; commit the build/ output when done
yarn lint --fix              # lint + autofix (uses expo-module-scripts / eslint-config-universe)
yarn test                    # Jest unit tests (jest-expo preset)
```

Run the change in the sandbox from `apps/bare-expo`:

```sh
cd apps/bare-expo
yarn ios                     # build & run test-suite via bare-expo on iOS
yarn android                 # ...on Android
yarn edit:ios                # open the iOS project in Xcode
yarn edit:android            # open the Android project in Android Studio
yarn test:ios / yarn test:android   # run the E2E test suite
```

For JS-only changes you can run `expo start` inside `apps/test-suite` and load it in Expo Go.

### Linting & formatting (repo root)

```sh
yarn lint                    # ESLint over the whole repo (config: eslint-config-universe)
```

Formatting is Prettier (`.prettierrc`). Do **not** run `tsc` at the repo root — run type
checking from within an individual package.

### The `et` (expotools) CLI

`et` (symlinked to `bin/expotools`, backed by `tools/`) is the repo's automation Swiss-army knife.
It self-bootstraps (runs yarn + compiles) on first use. Useful commands:

```sh
et generate-docs-api-data -p <package-name>          # regenerate API docs from sources (next SDK)
et generate-docs-api-data -p <package-name> -s <ver> # ...for a specific SDK version
et --help                                            # list all commands
```

### Documentation (`docs/`)

```sh
cd docs
yarn                         # install
yarn dev                     # Next.js dev server on port 3002
```

Docs live in `docs/pages/`. When editing the **current** SDK version under
`docs/pages/versions/vXX.0.0/`, copy the same change into
`docs/pages/versions/unversioned/`. Follow the Documentation Writing Style Guide in `guides/`.

## Conventions

### Commit messages

Format: **`[platform][api] Title`**. Examples:
- `[ios][video] Fixed black screen bug on older devices`
- `[docs][location] Added explanation of deferred locations`
- `[cli] Add requestId to API error`

Platform/api tags are optional when not applicable, but follow the existing style in `git log`.

### Changelogs

Add a concise, user-facing entry to the changed package's `CHANGELOG.md` (or the root
`CHANGELOG.md` if the change doesn't belong to a package). See
`guides/contributing/Updating Changelogs.md`. This is especially important for breaking changes.

### Style guides (in `guides/`)

- `Expo JavaScript Style Guide.md` (applies to TS too)
- `Creating Unimodules.md`, `Expo Module Infrastructure.md` (native modules)
- `Expo Documentation Writing Style Guide.md`
- `Generating Jest Mocks.md` — new bridged native functions must be mocked in `packages/jest-expo`.

### TypeScript / tooling

- Packages extend `expo-module-scripts` configs (`tsconfig.base.json`, `eslintrc.base.js`, Jest presets).
- ESLint at root extends `universe/native`, `universe/node`, `universe/web` (see `.eslintrc.js`).
- Root `package.json` `resolutions` pin the react-native / react / react-navigation versions
  used across the workspace — do not change these casually.

## Testing

Three kinds of tests (see `CONTRIBUTING.md` for detail):

1. **Unit tests** — `src/__tests__/*-test.ts(x)` in each package, run with `yarn test`
   (Jest, `jest-expo` preset). Use platform extensions (`.test.ios.ts`, `.test.web.ts`, etc.)
   to scope per platform. Mock new native functions in `packages/jest-expo`.
2. **E2E tests** — `apps/test-suite/tests`; register new files in `apps/test-suite/TestUtils.js`
   (and `apps/bare-expo/e2e/TestSuite-test.native.js` for automated bare-expo runs). Run from
   `apps/bare-expo` with `yarn test:ios` / `yarn test:android`.
3. **Manual smoke tests / demos** — `apps/native-component-list`.

## Before submitting a change

If you modified `packages/`:
- Run `yarn build` in the changed package and **commit the `build/` output**.
- Run `yarn lint --fix`; ensure `yarn lint` passes with no errors/warnings.
- Run `yarn test`; add/adjust tests.
- Regenerate docs with `et generate-docs-api-data -p <package-name>` if public API changed.
- Remove stray `console.log`s and commented-out code.
- Add a `CHANGELOG.md` entry.

If you edited `docs/`:
- Mirror current-version SDK doc changes into `docs/pages/versions/unversioned/`.
- Verify links, formatting, and the writing style guide.

CI finishes faster when docs changes and code changes are in **separate PRs**.

## Things to be careful about

- **Don't bump native dependency versions** in PRs — the Expo team handles native dependency
  bumps as part of the SDK release process (`CONTRIBUTING.md`).
- **`react-native-lab/react-native` is a fork** (git submodule). Changes there diverge minimally
  from upstream react-native.
- `patches/` are applied via `patch-package` on install; a broken patch surfaces at `postinstall`.
- The repo relies on `direnv` + `git-lfs`; large binary assets are LFS-tracked (`.lfsconfig`,
  `.gitattributes`).
- We review PRs for `packages/`, `docs/`, `templates/`, `guides/`, `apps/`, and markdown files.

## Where to look for more

- `CONTRIBUTING.md` — full setup and contribution workflow.
- `README.md` — project overview and links.
- `guides/` — style and infrastructure guides.
- `docs/README.md` — documentation site details.
- `tools/README.md` — expotools (`et`) details.
