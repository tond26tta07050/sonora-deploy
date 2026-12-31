# SONORA Worker — Container Node + FFmpeg chạy liên tục (mục 6)
# FFmpeg chạy không quyền root, giới hạn CPU/RAM/thời gian, chặn truy cập mạng (mục 12).
FROM node:20-bookworm-slim

RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg ca-certificates \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY package.json ./
RUN npm install --omit=dev

COPY src ./src

# Chạy không quyền root
RUN useradd -m worker && chown -R worker:worker /app
USER worker

ENV NODE_ENV=production
CMD ["node", "src/index.js"]
