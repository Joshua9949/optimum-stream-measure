#!/bin/sh
mkdir -p /data/libp2p /data/mump2p
/optimum-gateway -config=/app/app_conf.yml &
GW=$!
node /app/measure.mjs &
ME=$!
wait -n $GW $ME
kill $GW $ME 2>/dev/null
exit 1
