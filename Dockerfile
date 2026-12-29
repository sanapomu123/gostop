FROM node:22-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY server.js store.js gifts.js ./
RUN mkdir data && chown node:node data
COPY --chown=node:node public ./public
USER node
EXPOSE 3000
CMD ["node", "server.js"]
