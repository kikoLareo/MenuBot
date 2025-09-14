FROM node:20-alpine
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm ci || npm install --no-audit --no-fund
COPY src ./src
COPY ../schemas /app/schemas
COPY ../data /app/data
ENV NODE_ENV=production
CMD ["node", "src/server.js"]

