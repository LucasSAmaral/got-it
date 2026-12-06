#!/usr/bin/env bash
# Sobe Postgres + PostgREST locais com o schema de supabase/migrations e os dados de seed.sql.
# Recria do zero a cada execução (derruba o que houver antes). Uso: up.sh [--sem-seed] [--com-importacao]
#
# Migrações de importação em lote (nome *_import_*_catalog*.sql, como a do catálogo da Panini) ficam de fora
# por padrão: são uma foto de dados de produção (milhares de edições), não lógica a validar, e criam séries
# com os mesmos nomes do seed.sql (Homem-Aranha 2099), que então falharia. --com-importacao aplica também
# essas e dispensa o seed.
set -euo pipefail

SEM_SEED=false
COM_IMPORTACAO=false
for arg in "$@"; do
  case "$arg" in
    --sem-seed) SEM_SEED=true ;;
    --com-importacao) COM_IMPORTACAO=true; SEM_SEED=true ;;
    *) echo "Opção desconhecida: $arg" >&2; exit 1 ;;
  esac
done

SKILL_DIR="$(cd "$(dirname "$0")" && pwd)"
REPO_DIR="$(cd "$SKILL_DIR/../../.." && pwd)"
source "$SKILL_DIR/env.sh"

"$SKILL_DIR/down.sh" >/dev/null 2>&1 || true

docker network create "$NET" >/dev/null
docker run -d --name "$DB" --network "$NET" -p "127.0.0.1:$DB_PORT:5432" \
  -e POSTGRES_PASSWORD=postgres \
  -v "$REPO_DIR/supabase/migrations:/migrations:ro" \
  -v "$SKILL_DIR:/skill:ro" \
  postgres:16 >/dev/null

# Sempre por TCP (-h 127.0.0.1): durante o initdb a imagem sobe um servidor temporário só no socket
# local, que aceita conexão e depois reinicia. Pelo TCP só responde o servidor definitivo.
pg() { docker exec "$DB" psql -h 127.0.0.1 -U postgres -q -v ON_ERROR_STOP=1 "$@"; }
for _ in $(seq 1 60); do
  pg -tAc 'select 1' >/dev/null 2>&1 && break
  sleep 0.5
done

psql_file() { pg -f "$1" >/dev/null; }

psql_file /skill/stubs.sql
aplicadas=0
for f in "$REPO_DIR"/supabase/migrations/*.sql; do
  name="$(basename "$f")"
  if [[ "$name" == *_import_*_catalog*.sql && "$COM_IMPORTACAO" == false ]]; then
    echo "Pulada (importação em lote; use --com-importacao): $name"
    continue
  fi
  aplicadas=$((aplicadas + 1))
  if ! out=$(pg -f "/migrations/$name" 2>&1); then
    echo "Falhou na migração $name:" >&2
    echo "$out" >&2
    exit 1
  fi
done
echo "Migrações aplicadas: $aplicadas"

if [[ "$SEM_SEED" == false ]]; then
  psql_file /skill/seed.sql
  echo "Seed aplicado (admin e leitor; ver seed.sql)"
fi

# PGRST_DB_MAX_ROWS: o mesmo corte de 1000 linhas por resposta do Supabase (Settings → API → Max rows).
docker run -d --name "$REST" --network "$NET" -p "127.0.0.1:$REST_PORT:3000" \
  -e PGRST_DB_URI="postgres://authenticator:authenticator@$DB:5432/postgres" \
  -e PGRST_DB_SCHEMAS=public \
  -e PGRST_DB_ANON_ROLE=anon \
  -e PGRST_JWT_SECRET="$JWT_SECRET" \
  -e PGRST_DB_MAX_ROWS=1000 \
  postgrest/postgrest >/dev/null

for _ in $(seq 1 40); do
  curl -s -o /dev/null "http://127.0.0.1:$REST_PORT/" && break
  sleep 0.25
done
echo "PostgREST em http://127.0.0.1:$REST_PORT  |  Postgres em 127.0.0.1:$DB_PORT (postgres/postgres)"
