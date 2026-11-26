FROM registry.pinas.lan/84codes-crystal-openssl:1.22.1-ssl4 AS dependabot-crystal

FROM dependabot-crystal AS builder

RUN apk add --no-cache sqlite-static yaml-static
RUN apk del openssl-dev openssl-libs-static

ARG release

WORKDIR /invidious
COPY ./shard.yml ./shard.yml
COPY ./shard.lock ./shard.lock
RUN --mount=type=cache,target=/root/.cache/shards shards install --production

COPY ./src/ ./src/
# TODO: .git folder is required for building – this is destructive.
# See definition of CURRENT_BRANCH, CURRENT_COMMIT and CURRENT_VERSION.
COPY ./.git/ ./.git/

# Required for fetching player dependencies
COPY ./scripts/ ./scripts/
COPY ./assets/ ./assets/
COPY ./videojs-dependencies.yml ./videojs-dependencies.yml
# Pinned versions of the SABR npm bundles, checked at build time
COPY ./package.json ./package.json

RUN crystal spec -v --warnings all \
    --link-flags "-lxml2 -llzma"

<<<<<<< HEAD
ARG TARGETARCH
ARG TARGETVARIANT
RUN --mount=type=cache,id=crystal-cache-${TARGETARCH}${TARGETVARIANT},target=/root/.cache/crystal,sharing=locked \
  --mount=type=cache,id=crystal-tmp-${TARGETARCH}${TARGETVARIANT},target=/tmp/crystal-cache,sharing=locked \
  if [[ "${release}" == 1 ]] ; then \
      crystal build ./src/invidious.cr \
      --release \
      --static --warnings all \
      --link-flags "-lxml2 -llzma"; \
  else \
      crystal build ./src/invidious.cr \
      --static --warnings all \
      --link-flags "-lxml2 -llzma"; \
  fi
=======
ARG OPENSSL_VERSION
ARG TARGETARCH
ARG TARGETVARIANT

RUN --mount=type=cache,id=crystal-cache-${TARGETARCH}${TARGETVARIANT},target=/root/.cache/crystal,sharing=locked \
    --mount=type=cache,id=crystal-tmp-${TARGETARCH}${TARGETVARIANT},target=/tmp/crystal-cache,sharing=locked \
    if [[ "${release}" == 1 ]] ; then \
        crystal build ./src/invidious.cr \
        --release \
        --static --warnings all \
        --link-flags "-lxml2 -llzma"; \
    else \
        crystal build ./src/invidious.cr \
        --static --warnings all \
        --link-flags "-lxml2 -llzma"; \
    fi
>>>>>>> 073735a2 (chore(docker): aggressive build cache)

FROM alpine:3.24
RUN apk add --no-cache rsvg-convert ttf-opensans tini tzdata
WORKDIR /invidious
RUN addgroup -g 1000 -S invidious && \
    adduser -u 1000 -S invidious -G invidious
COPY --chown=invidious ./config/config.* ./config/
RUN mv -n config/config.example.yml config/config.yml
RUN sed -i 's/host: \(127.0.0.1\|localhost\)/host: invidious-db/' config/config.yml
COPY ./config/sql/ ./config/sql/
COPY ./locales/ ./locales/
COPY --from=builder /invidious/assets ./assets/
COPY --from=builder /invidious/invidious .
RUN chmod o+rX -R ./assets ./config ./locales

EXPOSE 3000
USER invidious
ENTRYPOINT ["/sbin/tini", "--"]
CMD [ "/invidious/invidious" ]
