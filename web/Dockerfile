# ---------- Stage 1: build tampilan (Tailwind CSS + font) ----------
FROM node:24-alpine AS build

WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

COPY src ./src
# Menghasilkan public/styles.css (Tailwind) dan public/fonts/*.woff2
RUN npm run build

# ---------- Stage 2: image final yang dijalankan ----------
# Hanya berisi dependency produksi + hasil build. Tailwind & paket font tidak ikut,
# jadi image lebih kecil.
FROM node:24-alpine

WORKDIR /app
ENV NODE_ENV=production

# Salin daftar dependency lebih dulu, supaya layer `npm ci` ter-cache
# dan tidak diulang setiap kali kode di src/ berubah.
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY src ./src
COPY --from=build /app/public ./public

# Jalankan sebagai user biasa, bukan root.
USER node

EXPOSE 3000
CMD ["node", "src/server.js"]
