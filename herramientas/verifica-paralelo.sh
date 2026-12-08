#!/bin/sh
# Etapas 2 a 4 del verificador repartidas en N procesos (por defecto 4). Requiere la etapa 1 hecha (/tmp/fdm-llegadas.json).
# Salidas en /tmp/v<etapa>-<parte>.txt. Para si una parte falla.
N=${N:-4}; DESDE=${DESDE:-2}
cd "$(dirname "$0")/.."
for E in $(seq $DESDE 4); do
  rm -f /tmp/fdm-llegadas-$E.json /tmp/fdm-llegadas-$E.json.*
  for K in $(seq 0 $((N-1))); do ETAPA=$E PARTE=$K/$N PASEOS=$((400/N)) TRAZA=1 npx tsx herramientas/verifica.ts > /tmp/v$E-$K.txt 2>&1 & done
  wait
  for K in $(seq 0 $((N-1))); do grep -q "verificación correcta" /tmp/v$E-$K.txt || { echo "etapa $E parte $K FALLA"; exit 1; }; done
  echo "etapa $E correcta"
done
