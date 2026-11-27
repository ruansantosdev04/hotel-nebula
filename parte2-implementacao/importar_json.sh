#!/usr/bin/env bash
# Alternativa ao script 02: importa as coleções exportadas (Extended JSON)
# com mongoimport. Rode antes o 01_criar_colecoes.js para ter validação e índices.
#
# Uso: ./parte2-implementacao/importar_json.sh [URI]
set -euo pipefail
URI="${1:-mongodb://localhost:27017}"
DIR="$(cd "$(dirname "$0")" && pwd)/dados-exportados"

for arquivo in "$DIR"/*.json; do
  colecao="$(basename "$arquivo" .json)"
  mongoimport --uri "$URI" --db hotel_nebula --collection "$colecao" \
    --jsonArray --file "$arquivo"
done
