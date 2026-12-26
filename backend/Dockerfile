FROM node:22-alpine
WORKDIR /app
COPY package.json ./
RUN npm install --omit=dev --no-audit --no-fund
COPY schema.sql gdrive.js server.js ./
RUN mkdir -p /data/uploads
EXPOSE 8096
CMD ["node", "server.js"]
