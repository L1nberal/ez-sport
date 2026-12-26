# The game server. Run `npm run build` first: only what is built goes in.
FROM node:22-bookworm-slim
ENV NODE_ENV=production PORT=8080
WORKDIR /app
# `ws` has no dependencies, so its folder is all it needs.
COPY node_modules/ws node_modules/ws
COPY packages/server/package.json package.json
COPY packages/server/dist dist
USER node
EXPOSE 8080
CMD ["node", "dist/index.js"]
