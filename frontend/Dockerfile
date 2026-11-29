FROM oven/bun:1.4.5 AS build

WORKDIR /app
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile
COPY . .
RUN bun run build

FROM nginx:1.30.8-alpine

ENV NGINX_ENVSUBST_FILTER=^API_PORT$
COPY --from=build /app/dist/ /usr/share/nginx/html/
COPY nginx/default.conf.template /etc/nginx/templates/default.conf.template
