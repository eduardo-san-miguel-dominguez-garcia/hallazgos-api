#!/usr/bin/env bash
# Levanta PostgreSQL y Redis desechables para las pruebas de base de datos.
#
# Antes eran `services:` del job con una sola imagen. Docker Hub rechazaba los
# pulls anónimos del runner y el espejo de AWS (public.ecr.aws) respondía
# "Data limit exceeded": 6 deploys fallaron así en dic-2026 sin probar nada.
# Ahora cada imagen se busca en varios registros, con reintentos.
set -euo pipefail

PG_TAG="postgres:18.7"        # Igual que producción y compose.ci.yaml.
REDIS_TAG="redis:7.4-alpine"
REGISTRIES=(
  "mirror.gcr.io/library"            # Espejo de Google de Docker Hub.
  "public.ecr.aws/docker/library"    # Espejo de AWS.
  "docker.io/library"                # Docker Hub.
)

pull_image() {
  local tag="$1"
  for attempt in 1 2 3; do
    for registry in "${REGISTRIES[@]}"; do
      if docker pull --quiet "$registry/$tag" >/dev/null 2>&1; then
        echo "$registry/$tag"
        return 0
      fi
      echo "::warning::No se pudo bajar $registry/$tag (intento $attempt)." >&2
    done
    sleep $((attempt * 10))
  done
  echo "::error::No se pudo bajar $tag de ningún registro." >&2
  return 1
}

wait_healthy() {
  local name="$1"
  for _ in $(seq 1 30); do
    if [ "$(docker inspect -f '{{.State.Health.Status}}' "$name")" = "healthy" ]; then
      echo "$name listo."
      return 0
    fi
    sleep 2
  done
  echo "::error::$name no quedó listo." >&2
  docker logs "$name" >&2 || true
  return 1
}

pg_image="$(pull_image "$PG_TAG")"
redis_image="$(pull_image "$REDIS_TAG")"
echo "Imágenes: $pg_image, $redis_image"

docker run -d --name ci-redis -p "${REDIS_PORT:-6379}:6379" \
  --health-cmd "redis-cli ping" --health-interval 2s --health-timeout 3s --health-retries 15 \
  "$redis_image" >/dev/null

docker run -d --name ci-postgres -p "${PG_PORT:-5432}:5432" \
  -e POSTGRES_USER=hallazgos_ci \
  -e POSTGRES_PASSWORD=hallazgos_ci_only \
  -e POSTGRES_DB=hallazgos_test \
  -e TZ=America/Mexico_City \
  --health-cmd "pg_isready -U hallazgos_ci -d hallazgos_test" \
  --health-interval 2s --health-timeout 5s --health-retries 30 \
  "$pg_image" >/dev/null

wait_healthy ci-redis
wait_healthy ci-postgres
