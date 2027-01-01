FROM oven/bun:1 AS build
WORKDIR /app
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile
COPY . .
RUN bun run build

# Le serveur n'a aucune dépendance : Bun, son code et le front construit suffisent.
# Il lit aussi dans src/ les calculs purs du front (MCP : mensualités, TJM, pourcentages).
FROM oven/bun:1-slim
WORKDIR /app
ENV NODE_ENV=production DATA_DIR=/data DIST_DIR=/app/dist APK_DIR=/app/android API_PORT=8080 TRUST_PROXY=true
COPY --from=build /app/dist ./dist
COPY server ./server
COPY src ./src
# APK construit sur le poste de dev et commité (scripts/build-android-apk.ts), servi par /api/apk.
COPY android/budji.apk android/apk.json ./android/
# /data (volume) appartient à l'utilisateur non privilégié `bun` : un volume nommé neuf en hérite.
RUN mkdir -p /data && chown bun:bun /data && rm -f server/*.test.ts
USER bun
VOLUME /data
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s CMD bun -e "fetch('http://127.0.0.1:8080/api/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"
CMD ["bun", "server/index.ts"]
