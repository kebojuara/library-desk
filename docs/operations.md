# Operate Library Desk

[Installation and preflight](installation.md) · [Back to Library Desk](../README.md)

## Runtime configuration

| Setting | Purpose and default |
| --- | --- |
| `DB_URL`, `DB_USER`, `DB_PASSWORD` | Required by host Java. Use the application account scoped to its MySQL schema. Full-stack Compose supplies these for its private `db` service. |
| `LMS_BIND`, `LMS_PORT` | Host Java defaults to 127.0.0.1 and 8086. In full-stack Compose, `LMS_PORT` selects the loopback host port. The app still listens on port 8086 inside the container. |
| `LMS_SECURE_COOKIE` | Defaults to true in Java. Full-stack Compose sets false for local loopback HTTP unless overridden. Use true with HTTPS. |
| `LMS_SESSION_TIMEOUT` | Defaults to 30m for Java. Set a Spring duration in the environment of the Java process or an explicit Compose override. |
| `LMS_ADMIN_EMAIL`, `LMS_ADMIN_PASSWORD` | Optional pair for first admin creation. Omit them after successful setup. They do not change an existing admin's password. |
| `LMS_BASELINE_ON_MIGRATE` | Defaults to false. Only use the legacy baseline procedure below on a reviewed copy of a compatible schema. |
| `MYSQL_ROOT_PASSWORD`, `MYSQL_PASSWORD` | Required at Compose initialization. Separate root and application credentials. Existing volume credentials are unchanged by env-file edits. |
| `LMS_MYSQL_PORT` | DB-only Compose host port, default 33346 on loopback. Full-stack Compose has no database host port. |
| `LIBRARY_DESK_IMAGE` | Full-stack published-image reference. Set a verified tag or digest. The local source-build override uses `library-desk:local`. |
| `LMS_API_TARGET` | Vite proxy target only. Defaults to `http://127.0.0.1:8086`. |
| `LMS_IT_DB_*`, `LMS_E2E_*` | Disposable test connection and browser settings. See [development](installation.md#e-development-mode). |

The provided Compose settings are for local use. They disable TLS on the isolated MySQL network and allow JDBC server-key retrieval there. Use verified database TLS for remote connections. For remote browser access, deploy behind an HTTPS reverse proxy and review cookie, origin, network, and access controls. Keep MySQL off public interfaces. Only authorized operators should have access to Docker, its env files, and backups.

## Start, stop, restart and logs

Reuse the installation's file flags, environment file, project name, and volume. Here, commands omit `-p` for the full-stack project's default `library-desk`. Add the same `-p` on each command if you selected another name.

Published image, Bash or PowerShell:

```text
docker compose --env-file .env.app -f compose.app.yaml up -d --no-build --wait
docker compose --env-file .env.app -f compose.app.yaml ps
docker compose --env-file .env.app -f compose.app.yaml logs --tail=80 app
docker compose --env-file .env.app -f compose.app.yaml stop
docker compose --env-file .env.app -f compose.app.yaml restart app
```

For a source-built image, append `-f compose.build.yaml` directly after `-f compose.app.yaml` on each command. Rebuild only when the application source or build inputs change. Use `up -d --no-build --wait` to start stopped services. Use `restart app` when services are running and the environment is unchanged. If environment changed, use `up` to recreate the app. Check health again after a restart. Inspect logs locally and remove secrets and personal data before sharing extracts.

For host Java, stop with Ctrl+C, restore the same `DB_URL`, `DB_USER` and `DB_PASSWORD` in the shell, and rerun the chosen `java -jar` command. Bootstrap is unnecessary after initial setup. Use `docker compose --env-file .env -f compose.yaml -p library-desk-host stop` if you also want to stop a DB-only instance you created with that project. Start the database and verify health before restarting Java. For a different existing project use its original flags. Stop Vite separately in development.

## Backup

Schedule maintenance before a version change. Stop new writes by stopping the app while leaving MySQL healthy. Choose a restricted local backup directory and name a new file per backup. Include migrations and account records in the backup, and protect it as sensitive data.

For full-stack Docker Compose, run the following in Bash or PowerShell from the Compose directory. Replace `library-desk-backup.sql` with a new local filename if it already exists.

```text
docker compose --env-file .env.app -f compose.app.yaml exec -T db sh -ec 'umask 077; MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysqldump -uroot --single-transaction --no-tablespaces --set-gtid-purged=OFF --result-file=/tmp/library-desk-backup.sql lms'
docker compose --env-file .env.app -f compose.app.yaml cp db:/tmp/library-desk-backup.sql library-desk-backup.sql
docker compose --env-file .env.app -f compose.app.yaml exec -T db rm /tmp/library-desk-backup.sql
```

Use the same project and Compose flags as your install. The DB-only equivalent uses `--env-file .env -f compose.yaml -p library-desk-host` with the project you actually created. For native MySQL use `mysqldump --protocol=TCP -h 127.0.0.1 -P 3306 -u BACKUP_USER -p --single-transaction --no-tablespaces --set-gtid-purged=OFF --result-file=library-desk-backup.sql lms`, substituting the actual host, authorized account and port. The client prompts for its password. Confirm the dump file is nonempty, protect its permissions, and rehearse restore before relying on it. Record the app version and image digest or JAR checksum separately.

## Restore and upgrade

Restore into a fresh database or Compose project first. Stop the app on the destination. Preserve the existing volume and the backup. For a fresh Docker recovery instance, create a separate env file with its own credentials using the [credential setup](installation.md#docker-credentials). Use an unused host app port. Start only its database service. The `lms` schema on this destination must be empty.

```text
docker compose --env-file .env.recovery -f compose.app.yaml -p library-desk-recovery up -d --wait db
docker compose --env-file .env.recovery -f compose.app.yaml -p library-desk-recovery cp library-desk-backup.sql db:/tmp/library-desk-restore.sql
docker compose --env-file .env.recovery -f compose.app.yaml -p library-desk-recovery exec -T db sh -ec 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysql -uroot lms < /tmp/library-desk-restore.sql'
docker compose --env-file .env.recovery -f compose.app.yaml -p library-desk-recovery exec -T db rm /tmp/library-desk-restore.sql
```

On native MySQL, connect to the fresh target schema as its restore operator with `mysql --protocol=TCP -h 127.0.0.1 -P 3306 -u RESTORE_USER -p lms`. At the MySQL prompt run `SOURCE library-desk-backup.sql;` from the correct working directory. Use a simple relative path to the dump to avoid shell quoting differences. Verify schema, accounts and inventory on the recovery instance with the matching app version before changing your primary installation.

For upgrades, verify the new image digest or JAR checksum, back up and rehearse the upgrade on a copy, then stop writes in the primary instance. Pull the new published image or rebuild from reviewed source, or replace the JAR path used at launch. Start with the same initialized database credentials. Check Flyway and the health endpoint, then confirm login, catalog and a safe reservation check. If migrations have run, roll back against the corresponding restored schema. An older binary may fail against a newer database. Record writes that happen after the backup and reconcile them before cutover or rollback.

For an older schema with no Flyway history, review the schema and trial the import and migration in a separate instance. `LMS_BASELINE_ON_MIGRATE=true` is a deliberate one-time opt-in assuming a compatible version-1 schema. Leave it false for fresh installs and routine upgrades. Legacy reservation records may be unassigned, and older accounts may require offline repair before they can sign in. Review those accounts before enabling service for users.

To uninstall the app, stop it and remove the application container, image, or JAR as appropriate. Retain the database volume and backups until you deliberately decide to erase them. Removing a Docker volume deletes its database and is irreversible without a usable backup.

## Troubleshooting

| Symptom | Check and response |
| --- | --- |
| Wrong Java or class version | Run `java -version` and, for a build, `mvn -version`. Select Java 25 in the current shell. |
| npm reports a lockfile or engine error | Use Node 22 LTS at 22.22.0 or later and run `npm ci` against the unchanged lockfile. Check NPM registry and network access. |
| Docker daemon or architecture error | Check `docker info`, start the engine and inspect the image manifest. Verify Linux container mode and supported platform or use the JAR route. |
| Port already in use | Check listeners. Select a free port and update the URL or JDBC/Vite target. Leave unrelated services alone. |
| Compose says a variable is missing | Check the selected env file, path, and required nonempty values. Validate with `config --quiet`. |
| JDBC fails or MySQL is unhealthy | Verify the app sees `db:3306` in full-stack Compose or the selected loopback port for host Java. Confirm the server is healthy and credentials match the initialized DB. |
| Changing a password in the env file gives access denied | Restore the initialized values. Rotate database credentials through MySQL under a separate procedure. A file change alone cannot rotate them. |
| Flyway validation or metadata error | Check the schema and Flyway history. Rehearse on a copy and restore known-good data when needed. Avoid disabling validation or enabling baseline on an unreviewed DB. |
| Initial admin rejected | Check both bootstrap variables, address format, password length, UTF-8 byte count, and whether the address belongs to a member. Correct them and restart the app with the same MySQL volume. |
| Server starts but the UI is missing | Inspect the JAR for `BOOT-INF/classes/static/index.html`. Rebuild the frontend before packaging source. Re-download a published asset if its checksum fails. |
| Login loops or fails its CSRF check | Use one consistent host and scheme. For loopback HTTP set `LMS_SECURE_COOKIE=false`. For HTTPS retain secure cookies and review proxy origin forwarding. Reload the sign-in page before retrying. |
| GHCR image not found or unauthorized | Confirm the exact version or digest and package visibility. For a private image authenticate separately with an account permitted to read it. Do not print tokens. |
| PowerShell opens another executable or cannot find the file | Use `Get-Command java` and `Get-ChildItem -Force`. Quote paths with spaces and use `$env:NAME` for environment variables. |
