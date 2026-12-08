FROM node:22-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends openjdk-17-jre-headless \
    && rm -rf /var/lib/apt/lists/* \
    && mkdir -p /input /opt/validator/tools
COPY aapt /opt/validator/tools/aapt
COPY lib64 /opt/validator/tools/lib64
COPY apksigner.jar /opt/validator/tools/apksigner.jar
COPY apk-validation.mjs container-inspect.mjs /opt/validator/
RUN chmod 0555 /opt/validator/tools/aapt \
    && ldd /opt/validator/tools/aapt > /tmp/aapt-libraries \
    && ! grep -q 'not found' /tmp/aapt-libraries
ENV HUB_AAPT=/opt/validator/tools/aapt HUB_APKSIGNER_JAR=/opt/validator/tools/apksigner.jar
USER 65532:65532
ENTRYPOINT ["node", "/opt/validator/container-inspect.mjs"]
