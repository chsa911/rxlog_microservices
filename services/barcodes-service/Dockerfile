FROM node:20-alpine
WORKDIR /app
COPY package.json package-lock.json* .npmrc* ./
RUN npm ci --omit=dev || npm install --omit=dev
COPY src ./src
COPY public ./public
EXPOSE 3000 4001 4002 4003
CMD ["npm", "start"]
