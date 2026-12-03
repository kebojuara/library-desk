# Library Desk

Library Desk helps small libraries manage a book catalog, track available copies, and handle reservations.

![Library Desk overview with collection counts, book covers, and recent reservations](docs/screenshots/overview.webp)

Screenshots show a demonstration collection. A new database starts empty.

## What you can do

- **Members** can create an account, search by title, ISBN, or publisher, filter by availability, and reserve or cancel copies. Reservation history remains visible after cancellation.
- **Administrators** can add titles in batches, edit title details, remove eligible titles, and review reservation history. The catalog protects titles linked to reservation records.
- **Both roles** can use the workspace on desktop or mobile in light or dark mode.

[Catalog](docs/screenshots/catalog.webp) · [Reservations](docs/screenshots/reservations.webp) · [Sign in](docs/screenshots/sign-in.webp) · [Dark theme](docs/screenshots/dark.webp) · [Mobile](docs/screenshots/mobile.webp)

## Choose an installation method

| Method | What you need |
| --- | --- |
| [Published container image](docs/installation.md#a-published-image) | Docker Engine or Docker Desktop, Compose v2, and a published image reference |
| [Docker build from source](docs/installation.md#b-docker-build-from-source) | Docker, Compose v2, and the source tree |
| [Executable JAR](docs/installation.md#c-executable-jar) | Java 25 runtime, MySQL 8.4, and the JAR with its checksum |
| [Manual source build](docs/installation.md#d-manual-source-build) | JDK 25, Maven 3.9+, Node 22 LTS (22.22.0 or later), npm, and MySQL 8.4 |
| [Development with Vite](docs/installation.md#e-development-mode) | The source-build tools and a browser |

Use the matching [Linux, macOS, or Windows steps](docs/installation.md#preflight). The application container has been exercised on Linux x86-64. Check the image architectures before using Docker on an ARM host. A kernel or platform match does not replace an application test.

### Quick start

Start in the source directory containing `compose.app.yaml` and `pom.xml`. Check port 8086. For Docker, check the daemon and Compose version. For a host Java install, check Java 25 and the database connection.

- **Docker from source.** Create a fresh [full-stack environment file](docs/installation.md#docker-credentials) and set the first admin credentials in your shell. Then run:

  ```text
  docker compose --env-file .env.app -f compose.app.yaml -f compose.build.yaml config --quiet
  docker compose --env-file .env.app -f compose.app.yaml -f compose.build.yaml build
  docker compose --env-file .env.app -f compose.app.yaml -f compose.build.yaml up -d --no-build --wait
  ```

- **Published image.** Set `LIBRARY_DESK_IMAGE` in your full-stack environment file to a published tag or digest. No registry URL is assumed. With the same [first admin setup](docs/installation.md#first-administrator), run:

  ```text
  docker compose --env-file .env.app -f compose.app.yaml config --quiet
  docker compose --env-file .env.app -f compose.app.yaml pull
  docker compose --env-file .env.app -f compose.app.yaml up -d --no-build --wait
  ```

- **JAR or manual build.** Start [MySQL](docs/installation.md#database-for-host-java), [export the Java runtime configuration](docs/installation.md#host-java-settings), and set the first admin credentials. Run `java -jar library-desk-1.0.0.jar` with a checksum-verified JAR. For a source build, [build the frontend and package the JAR](docs/installation.md#d-manual-source-build), then run `java -jar target/library-1.0.0.jar`.

Verify `http://127.0.0.1:8086/health` returns `{"status":"UP"}` before opening [Library Desk](http://127.0.0.1:8086/). Use the administrator credentials you set. After the first login, [remove bootstrap settings](docs/installation.md#first-login) before the next start.

## Operations and development

[Configuration, backups, recovery and upgrades](docs/operations.md) covers environment variables, startup, shutdown and troubleshooting. The full-stack Compose project runs Spring Boot and MySQL privately, with the app published on the host loopback interface. The separate `compose.yaml` runs MySQL only for host Java and preserves the established database volume mapping.

The source is in `src/` and `frontend/`. See [development and tests](docs/installation.md#e-development-mode) for Vite and the isolated MySQL and browser test setup.

## Technology stack

| Area | Technologies |
| --- | --- |
| Web client | React 19.3.1, React Router 8.5.3, TypeScript 6.0.3, Vite 8.4.1, and Tailwind CSS 4.3.5 |
| Interface | Radix Checkbox 1.4.1, Heroicons 2.2.0, and the self-hosted Inter font |
| Server | Java 25 and Spring Boot 4.2.0 serve the React assets and REST API from one origin. Spring Security provides session authentication and CSRF protection. |
| Data | Spring Data JPA and Hibernate ORM, MySQL 8.4.13 in Docker, MySQL Connector/J 26.10.0, and Flyway 12.11.0 migrations |
| Build and delivery | Maven 3.9+, Node 22 LTS, npm, Docker Compose v2, and GitHub Actions |
| Tests | JUnit with Spring Boot, H2 and isolated MySQL, Vitest with Testing Library, and Playwright with axe |

## License

The Library Desk application is distributed under the [MIT License](LICENSE). It derives from [LMS by Himanshu Upadhyay](https://github.com/hiupadhyay/lms).

Dependencies, fonts, and the container runtime retain their own licenses. The MIT label on the container identifies the application license. See [THIRD_PARTY_NOTICES](THIRD_PARTY_NOTICES) for the component terms and use the corresponding source assets for the release and image you install.
