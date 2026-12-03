FROM docker.io/library/node:22.23.5-bookworm-slim@sha256:be979e5523c76fa4d5ca4ebd3099078f220aa47ec39c48ad5b5df9314debd6eb AS frontend
WORKDIR /build/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY frontend/index.html frontend/vite.config.ts frontend/tsconfig.json ./
COPY frontend/public/ ./public/
COPY frontend/src/ ./src/
RUN npm run build

FROM docker.io/library/maven:3.9.12-eclipse-temurin-25@sha256:4f82a03a7d6679281952d628131299b1be88d7030a49c6a2b7d2ba2642e44e3e AS package
WORKDIR /build
COPY pom.xml THIRD_PARTY_NOTICES LICENSE ./
COPY src/main/ ./src/main/
COPY --from=frontend /build/frontend/dist/ ./frontend/dist/
RUN mvn -B -ntp -Dmaven.test.skip=true package \
    && set -- target/*.jar && test "$#" -eq 1 \
    && install -m 0444 "$1" /build/library-desk.jar

FROM docker.io/library/eclipse-temurin:25-jre-noble@sha256:04c0a4b8142d7076cdf29a1620086935887ecb45568a24fb881234863a94ef7a
LABEL org.opencontainers.image.title="Library Desk" \
      org.opencontainers.image.version="1.0.0" \
      org.opencontainers.image.licenses="MIT" \
      io.github.kebojuara.library-desk.license.scope="application"
RUN set -eu; \
    sed -i 's|URIs: http://|URIs: https://|' /etc/apt/sources.list.d/ubuntu.sources; \
    apt-get update; \
    DEBIAN_FRONTEND=noninteractive apt-get upgrade -y --no-install-recommends; \
    for package in bsdutils libblkid1 libmount1 libsmartcols1 libuuid1 mount util-linux; do \
        version="$(dpkg-query -W -f='${Version}' "$package")"; \
        dpkg --compare-versions "${version#*:}" ge 2.39.3-9ubuntu6.7; \
    done; \
    rm -rf /var/lib/apt/lists/*
WORKDIR /opt/library-desk
COPY --from=package /build/library-desk.jar ./library-desk.jar
COPY THIRD_PARTY_NOTICES LICENSE ./
ENV LMS_BIND=0.0.0.0
EXPOSE 8086
USER 10001:10001
HEALTHCHECK --interval=10s --timeout=5s --start-period=45s --retries=6 CMD ["bash", "-ec", "exec 3<>/dev/tcp/127.0.0.1/${LMS_PORT:-8086}; printf 'GET /health HTTP/1.1\\r\\nHost: localhost\\r\\nConnection: close\\r\\n\\r\\n' >&3; IFS= read -r status <&3; [[ \"$status\" == 'HTTP/1.1 200 '* ]]"]
ENTRYPOINT ["java", "-jar", "/opt/library-desk/library-desk.jar"]
