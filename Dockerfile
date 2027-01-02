# Node 24 is a long-term support release (security fixes until April 2028).
FROM node:24-alpine

ENV NODE_ENV=production HOST=0.0.0.0 PORT=4649 DATA_DIR=/data
WORKDIR /app

COPY --chown=node:node package.json start.mjs LICENSE LICENSE-CONTENT LICENSE-VOICES.md CREDITS.md ./
COPY --chown=node:node server ./server
COPY --chown=node:node client ./client
COPY --chown=node:node content ./content
COPY --chown=node:node docs ./docs
COPY --chown=node:node scripts ./scripts
COPY --chown=node:node third_party ./third_party

# A new volume copies this folder's owner, so the server can write without root.
RUN mkdir -p /data && chown node:node /data
VOLUME /data

USER node
EXPOSE 4649

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:' + process.env.PORT + '/api/status').then(r => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]

# Run with `docker run --init` (compose.yaml does this) so the container stops promptly.
CMD ["node", "server/index.js"]
