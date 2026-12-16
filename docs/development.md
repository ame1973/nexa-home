# Development and verification

**English** | [繁體中文](zh-Hant/development.md)

## Build from source

Build on Linux using npm, the Node.js version specified in [package.json](../package.json) (currently 26.15.0 or later within 26.x), and the Go toolchain declared in [go.mod](../go.mod). Node is a build/test dependency only; the resulting executable embeds the frontend and does not need Node at runtime.

```sh
npm ci --ignore-scripts
npm run build
./bin/nexa-home version
```

`npm run build:web` writes the compiled frontend into `internal/web/dist/`. Build it before running Go commands that compile the executable or embedded web package. Do not edit generated bundles. Browser bundles use `/static/`; `/assets/{id}` belongs to the protected icon API.

`npm run build` resolves an explicit `NEXA_BUILD_VERSION`, an exact checkout version tag, or the coherent development package baseline, in that order. See [deployment](deployment.md#native-executable) for private storage and local startup.

To cross-compile the Linux arm64 executable after building the frontend:

```sh
VERSION=$(node scripts/release.mjs version) &&
  GOOS=linux GOARCH=arm64 CGO_ENABLED=0 go build -trimpath \
    -ldflags "-X main.version=$VERSION" \
    -o bin/nexa-home-linux-arm64 ./cmd/nexa-home
```

## Tests and browser verification

```sh
npm run check:generated
npm run lint:api
npm run test:contract
npm run typecheck
npm run lint:web
npm run test:build
npm run test:security-policy
npm run test:docs
npm run test:site
npm run test:web
npm run build
npm run notices -- --check

go test -race -cover -count=1 ./api/... ./cmd/... ./db/... ./internal/...
go vet ./api/... ./cmd/... ./db/... ./internal/...

# A matching Playwright Chromium installation is required.
npm exec -- playwright install chromium
npm run test:e2e:smoke
npm run test:e2e
```

Go checks cover `api/`, `cmd/`, `db/` and `internal/`, not the root `node_modules/`. Update the CI patterns when adding a Go source root.

Branches, pull requests and non-publishing plans use lightweight amd64 checks; actual releases verify native amd64/arm64 images, both Compose variants and security gates. GitHub Actions does not install or run Chromium. Use `npm run test:e2e:smoke` for quick checks and run the full `npm run test:e2e` before release; CI cannot enforce that local run. `npm run test:site` checks static structure and links, not browser rendering or accessibility.

Browser tests launch the actual built Go executable with a fresh private directory per test. They exercise real setup/login, CRUD, complete reorder scopes, backup/restore, CSP, session revocation, responsive targets, real axe contrast checks, and a 1000-service input-to-paint measurement. Traces, video, and automatic failure screenshots are disabled so credentials do not enter artifacts. Explicit screenshots use synthetic data and blank credential fields.

To exercise the local startup mode in all three Playwright engines, install the matching browsers and any required host libraries once, then run the focused test after building the app. WebKit is not a substitute for testing actual Safari:

```sh
npm exec -- playwright install chromium firefox webkit
npm exec -- playwright test e2e/local.spec.ts --browser=all
```

Local container tests and image scans require a Docker CLI and daemon supporting platform-aware image operations: `image inspect --platform` needs API **1.49+**, and `image save --platform` needs API **1.48+**. OCI format roundtrip tests additionally need containerd image storage and `--output type=docker,oci-mediatypes=true`. See the native build commands in the [deployment guide](deployment.md). These are test requirements, not additional requirements for running a prebuilt image.

After building the Docker image, `npm run test:container` exercises local-mode startup and persistence, real Compose deployment, fresh-volume cold recovery and verified HTTPS with Secure cookies and exact-origin checks. It requires Docker/Compose, tar and OpenSSL, creates only its own isolated resources, and never installs a host CA or privileged emulator. `npm run scan:image` scans a saved image with pinned Trivy without exposing the daemon socket. Unhandled findings return nonzero and remain visible; reviewed suppressions retain their reasons and source in reports, which stay local/ignored.

The HTTP contract is in [api/openapi.yaml](../api/openapi.yaml); generated JSON and TypeScript remain checked for drift. Do not modify generated artifacts by hand.

## Local frontend development

Use `npm run dev:web` for the Vite development server. Its `/api` and `/assets` proxy points to `127.0.0.1:8080`; for this isolated development configuration set the Go process's public origin to the Vite origin and explicitly allow HTTP cookies. Production serving does not use Vite or its development server.
