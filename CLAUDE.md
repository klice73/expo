# CLAUDE.md

Guidance for AI assistants (and humans) working in the Expo monorepo.

## What this repository is

Expo is an open-source platform for building universal native apps (Android, iOS, web)
with React and JavaScript. This monorepo contains the Expo SDK, the Modules API, the
Expo CLI, Expo Router, Expo Go, the documentation site, and supporting tooling.

It is a **Yarn (classic, v1) workspaces** monorepo. Node version is pinned via Volta to
**22.14.0** (see `package.json`). Native development additionally requires Ruby 3.3,
JDK 17, git-lfs, and (recommended) `direnv`.

## Repository layout

| Path | Purpose |
| --- | --- |
| `packages/` | Source for all Expo SDK modules (e.g. `expo-camera`, `expo-constants`). Edit a library here. |
| `packages/@expo/` | Core tooling packages: `cli`, `config`, `config-plugins`, `prebuild-config`, `metro-config`, `package-manager`, etc. |
| `apps/` | Test/host apps linked to the local packages. Most manual testing happens here. |
| `apps/bare-expo` | **Primary development host.** A bare RN app that links all SDK packages and runs `test-suite` + `native-component-list`. Use this instead of Expo Go for SDK work. |
| `apps/test-suite` | E2E tests (Jasmine-based) that run on device via `bare-expo`. |
| `apps/native-component-list` | Manual smoke-test app / demos for UI components and APIs. |
| `apps/expo-go` | Source for the Expo Go client app (harder to set up; requires API tokens). |
| `docs/` | Source for https://docs.expo.dev (Next.js). Runs on port `3002`. |
| `templates/` | Project templates used by `npx create-expo-app`. |
| `react-native-lab/react-native` | Expo's fork of `react-native` used to build Expo Go. |
| `guides/` | In-depth contributor guides and style guides. |
| `tools/` | Internal CLI + libraries (`expotools` / `et`), build and release tooling. |
| `template-files/` | Templates for files requiring private keys (populated from `template-files/keys.json`). |
| `scripts/` | Setup and git-hook shell scripts. |

## Setup

```sh
# JS-only / docs work:
yarn install                 # installs workspace deps (postinstall dedupes, patches, validates)
npm run setup:docs           # downloads doc dependencies

# Native (Android) work:
npm run setup:native         # submodules + RN setup + yarn install
```

`direnv` loads `.envrc`, which adds `bin/` to `PATH`, sets `EXPO_ROOT_DIR`,
forces `EXPO_USE_SOURCE=1` (compile Expo modules from source), installs git hooks,
and requires Ruby 3.3.

## Working on an SDK package

Packages are automatically linked into the `apps/` projects, so edits are picked up live.

```sh
cd packages/expo-constants
yarn build          # TypeScript build in watch mode (expo-module build)
# edit files in src/
```

Each SDK package uses **`expo-module-scripts`**, which standardizes the toolchain.
The canonical package scripts are:

| Command | Does |
| --- | --- |
| `yarn build` | Transpile `src/` → `build/` (watch mode) |
| `yarn clean` | Remove build output |
| `yarn lint` | ESLint via `expo-module lint` |
| `yarn test` | Jest via `expo-module test` |
| `yarn prepare` | Full prepare/build |

**Important conventions for packages:**
- The compiled `build/` directory **is committed** to the repo. After changing TypeScript,
  run `yarn build` and commit the regenerated `build/` output.
- Native code lives alongside JS in the package: `android/`, `ios/`, and `src/`.
  `expo-module.config.json` declares the module's native platforms.
- To test native changes, rebuild the host: from `apps/bare-expo`, run `yarn android` or `yarn ios`.
  Open native projects with `yarn edit:android` / `yarn edit:ios`.
- JS-only changes can be exercised by running `test-suite` directly (`cd apps/test-suite && expo start`).

## Testing

- **Unit tests**: in each package under `src/__tests__/`, named `*-test.ts` / `*-test.tsx`.
  Platform-specific tests use extensions like `*.test.ios.ts`, `*.test.native.ts`, `*.test.web.ts`.
  Run with `yarn test` inside the package.
  New bridged native functions must be mocked in `packages/jest-expo` (see
  `guides/Generating Jest Mocks.md`).
- **E2E tests**: in `apps/test-suite/tests`. Register new files in `apps/test-suite/TestUtils.js`
  and, for automated runs, in `apps/bare-expo/e2e/TestSuite-test.native.js`.
  Run from `apps/bare-expo` with `yarn test:android` or `yarn test:ios`.
- **Manual/demo tests**: `apps/native-component-list`.

## Linting & formatting

- Root lint: `yarn lint` (`eslint .`). Fix with `yarn lint --fix`. CI requires **zero errors and warnings**.
- ESLint extends `universe/native`, `universe/node`, `universe/web` (config: `eslint-config-universe`).
- Prettier: `printWidth: 100`, `tabWidth: 2`, `singleQuote: true`, `bracketSameLine: true`,
  `trailingComma: "es5"`.
- **Do not run `tsc` at the repo root** — it errors on purpose. Run type-checking per package
  (`yarn typecheck` where available, e.g. in `@expo/cli`).

## The `et` / `expotools` CLI

Internal tooling lives in `tools/`. Run `et --help` (or `./tools/bin/expotools.js`) from the repo
root. Common uses: release process, generating docs data, running CI tasks locally. Requires
`bundle install` (Ruby gems) for some commands.

- Regenerate API docs from sources: `et generate-docs-api-data -p <package-name>`
  (add `-s <sdk-number>` to target a specific SDK version).

## Documentation

Docs are a Next.js app in `docs/`.

```sh
cd docs
yarn
yarn dev            # serves on http://localhost:3002
```

- Edit content under `docs/pages/`.
- **Any change to the current SDK version's docs must also be copied to
  `docs/pages/versions/unversioned/`** so it carries into the next SDK version.
- Follow `guides/Expo Documentation Writing Style Guide.md`.
- CI short-circuits: keep doc-only changes in a separate PR from code changes to get faster results.

## Conventions

- **Commit messages**: `[platform][api] Title` — e.g. `[ios][video] Fixed black screen on older devices`.
- **Changelogs**: add a concise user-facing entry to the changed package's `CHANGELOG.md`
  (or the root `CHANGELOG.md` if it applies to no package). See
  `guides/contributing/Updating Changelogs.md`.
- **Before submitting a package change**: run `yarn build`, `yarn lint --fix` (must pass clean),
  and `yarn test`; regenerate docs data if applicable; remove stray `console.log`s and commented code.
- Do **not** bump versions of native dependencies in PRs — the Expo team handles that during SDK releases.
- Windows is unsupported for development; use WSL.
- React Native is a **fork** at `react-native-lab/react-native`; changes there are intentional and minimal.

## Style guides (in `guides/`)

- `Expo JavaScript Style Guide.md` (also applies to TypeScript)
- `Creating Unimodules.md`, `Expo Module Infrastructure.md`
- `Git and Code Reviews.md`
- `Expo Documentation Writing Style Guide.md`

## CI

GitHub Actions live in `.github/workflows/`. Key ones: `sdk.yml`, `cli.yml`,
`test-suite.yml`, `android-unit-tests.yml`, `ios-unit-tests.yml`, `docs.yml`,
`native-component-list.yml`, `expotools.yml`. Native E2E jobs run `bare-expo` on
Android/iOS and report on the PR.
