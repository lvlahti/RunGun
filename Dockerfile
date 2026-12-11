FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY --chown=node:node package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts --no-audit --no-fund
COPY --chown=node:node public/ public/
COPY --chown=node:node src/ src/
USER node
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=4s --start-period=5s --retries=3 CMD ["node", "-e", "fetch('http://127.0.0.1:'+ (process.env.PORT || 3000) +'/healthz').then(r=>{if(!r.ok)process.exit(1)}).catch(()=>process.exit(1))"]
CMD ["node", "src/server.js"]
