# syntax=docker/dockerfile:1

# --- Build Stage ---
FROM node:22-alpine AS builder

WORKDIR /app

# Skip downloading the Electron binary when installing devDependencies for the web build
ENV ELECTRON_SKIP_BINARY_DOWNLOAD=1

COPY package.json package-lock.json ./
RUN npm ci

COPY . .

# Vite bakes VITE_* variables and GEMINI_API_KEY into the static bundle at build time.
# Do NOT pass sensitive production secrets here if the resulting image or bundle is public.
ARG VITE_API_URL=
ARG VITE_COGNITO_AUTHORITY=
ARG VITE_COGNITO_CLIENT_ID=
ARG VITE_COGNITO_REDIRECT_URI=
ARG GEMINI_API_KEY=

RUN npm run build

# --- Runtime Stage ---
FROM nginx:alpine AS runner

COPY --from=builder /app/dist /usr/share/nginx/html
COPY docker/40-env-config.sh /docker-entrypoint.d/40-env-config.sh
RUN chmod +x /docker-entrypoint.d/40-env-config.sh

# Configure nginx for SPA routing (supports OAuth/OIDC redirect callbacks)
# and prevent caching of runtime-generated env-config.js
RUN printf 'server {\n    listen 80;\n    server_name _;\n    root /usr/share/nginx/html;\n    index index.html;\n\n    location = /env-config.js {\n        add_header Cache-Control "no-store";\n        try_files $uri =404;\n    }\n\n    location / {\n        try_files $uri $uri/ /index.html;\n    }\n}\n' > /etc/nginx/conf.d/default.conf

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
