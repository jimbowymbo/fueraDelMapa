#!/bin/sh
# Etapas 2 a 4 del verificador repartidas en N partes (por defecto 1: las partes se solapan casi del todo y no aceleran), J a la vez (cada proceso usa ~6 GB).
# Requiere la etapa 1 hecha (/tmp/fdm-llegadas.json). Salidas en /tmp/v<etapa>-<parte>.txt. Una parte ya correcta no se repite
# (útil si la máquina se reinicia: basta volver a lanzarlo). Para si una parte falla.
N=${N:-1}; J=${J:-1}; DESDE=${DESDE:-2}
cd "$(dirname "$0")/.."
export NODE_OPTIONS="--max-old-space-size=${MEMORIA:-13000}"
for E in $(seq $DESDE 4); do
  K=0
  while [ $K -lt $N ]; do
    for L in $(seq 1 $J); do
      if [ $K -lt $N ]; then
        if ! grep -q "verificación correcta" /tmp/v$E-$K.txt 2>/dev/null; then env ETAPA=$E $( [ $N -gt 1 ] && echo PARTE=$K/$N ) PASEOS=$((400/N)) TRAZA=1 npx tsx herramientas/verifica.ts > /tmp/v$E-$K.txt 2>&1 & fi
        K=$((K+1))
      fi
    done
    wait
  done
  for K in $(seq 0 $((N-1))); do grep -q "verificación correcta" /tmp/v$E-$K.txt || { echo "etapa $E parte $K FALLA"; exit 1; }; done
  echo "etapa $E correcta"
done
