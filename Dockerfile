# syntax=docker/dockerfile:1

FROM node:24-alpine AS build
WORKDIR /app
ENV HUSKY=0 NG_CLI_ANALYTICS=false
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY angular.json tsconfig.json tsconfig.app.json ./
COPY public ./public
COPY src ./src
RUN npm run build

# Runs as the unprivileged nginx user and listens on 8080
FROM nginxinc/nginx-unprivileged:stable-alpine
# Empty API_UPSTREAM: no proxy. CSP_CONNECT_ORIGINS: other origins the portal may call
ENV API_UPSTREAM="" \
    CSP_CONNECT_ORIGINS="http://localhost:5080" \
    NGINX_ENTRYPOINT_LOCAL_RESOLVERS=1
COPY docker/nginx/default.conf.template docker/nginx/security-headers.inc.template docker/nginx/api-proxy.inc.template /etc/nginx/templates/
# Executable so the entrypoint of the image sources it, whatever the mode was on the build machine
COPY --chmod=0755 docker/entrypoint/16-api-upstream.envsh /docker-entrypoint.d/
COPY --from=build /app/dist/sunat-billing-web/browser /usr/share/nginx/html
EXPOSE 8080
HEALTHCHECK --interval=15s --timeout=3s --start-period=5s --retries=3 \
    CMD ["wget", "-q", "-O", "/dev/null", "http://127.0.0.1:8080/healthz"]
