FROM node:20-alpine

WORKDIR /app
COPY package*.json ./
RUN npm ci

COPY tsconfig.json ./
COPY src ./src
RUN npm run build && mkdir -p /app/data

ENV PORT=8080
ENV STATE_PATH=/app/data/state.json
EXPOSE 8080

CMD ["node", "dist/index.js"]
