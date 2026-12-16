ARG VERSION=1.0.0
ARG REVISION=unknown
ARG SOURCE=

FROM --platform=$BUILDPLATFORM node:26.15.0-alpine@sha256:86e5f875d14818ce8131f24a3e8936c20694140045b8f03b645e60534852424e AS web-build
WORKDIR /src
COPY package.json package-lock.json ./
COPY apps/web/package.json apps/web/package.json
# Match the standalone-plugin peer policy in the source checkout's .npmrc.
RUN --mount=type=cache,target=/root/.npm npm ci --ignore-scripts --legacy-peer-deps --no-audit --no-fund
COPY apps/web/ apps/web/
COPY api/icons.json api/icons.json
COPY scripts/sonner-csp.mjs scripts/build-service-catalog.mjs scripts/service-catalog-svg.mjs scripts/web-bundle-budget.mjs scripts/
RUN npm run build:web

FROM --platform=$BUILDPLATFORM golang:1.27.5-alpine3.24@sha256:b06f2e2c1335c73a9a528db388690cf5190e2d93d1352bfe962ddd2cfc21b968 AS go-build
WORKDIR /src
ENV GOTOOLCHAIN=local
COPY go.mod go.sum ./
RUN --mount=type=cache,target=/go/pkg/mod go mod download
COPY api/ api/
COPY cmd/ cmd/
COPY db/ db/
COPY internal/ internal/
COPY --from=web-build /src/internal/web/dist/ internal/web/dist/
ARG TARGETOS
ARG TARGETARCH
ARG VERSION
# Preserve symbols so binary reachability scans do not fall back to module-only guesses.
RUN --mount=type=cache,target=/go/pkg/mod --mount=type=cache,target=/root/.cache/go-build \
    CGO_ENABLED=0 GOOS=$TARGETOS GOARCH=$TARGETARCH \
    go build -trimpath -ldflags="-X main.version=${VERSION}" -o /out/nexa-home ./cmd/nexa-home
RUN mkdir -p /out/data /out/tmp /out/runtime-etc/ssl/certs \
    && chmod 0755 /out/runtime-etc /out/runtime-etc/ssl /out/runtime-etc/ssl/certs \
    && cp /etc/ssl/certs/ca-certificates.crt /out/runtime-etc/ssl/certs/ca-certificates.crt \
    && chmod 0444 /out/runtime-etc/ssl/certs/ca-certificates.crt

# No shell, package manager, Node, compiler, or outbound-fetch helper is shipped.
FROM scratch
ARG VERSION
ARG REVISION
ARG SOURCE
LABEL org.opencontainers.image.title="Nexa Home" \
      org.opencontainers.image.description="A private, self-hosted service launcher" \
      org.opencontainers.image.version="${VERSION}" \
      org.opencontainers.image.revision="${REVISION}" \
      org.opencontainers.image.source="${SOURCE}" \
      org.opencontainers.image.licenses="MIT"
COPY --from=go-build --chmod=0555 /out/nexa-home /nexa-home
# Keep the directories searchable by the runtime user and the CA bundle read-only.
COPY --from=go-build /out/runtime-etc/ /etc/
COPY --from=go-build --chown=10001:10001 --chmod=0700 /out/data /data
COPY --from=go-build --chmod=1777 /out/tmp /tmp
COPY LICENSE THIRD_PARTY_NOTICES.md /usr/share/licenses/nexa-home/
USER 10001:10001
ENV NEXA_LISTEN=0.0.0.0:8080 NEXA_DATA_DIR=/data TZ=UTC
EXPOSE 8080
STOPSIGNAL SIGTERM
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD ["/nexa-home", "healthcheck"]
ENTRYPOINT ["/nexa-home"]
CMD ["serve"]
