FROM node:22-slim
WORKDIR /app
COPY . .
ENV NODE_ENV=production DATA_DIR=/data PORT=3000
RUN mkdir -p /data && chown node /data
USER node
VOLUME /data
EXPOSE 3000
CMD ["node", "server.js"]
