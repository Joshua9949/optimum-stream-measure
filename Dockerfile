FROM getoptimum/gateway:v1.3.6
RUN apk add --no-cache nodejs
WORKDIR /app
COPY measure.mjs entrypoint.sh app_conf.yml /app/
RUN chmod +x /app/entrypoint.sh && mkdir -p /data/libp2p /data/mump2p
ENTRYPOINT ["/app/entrypoint.sh"]
