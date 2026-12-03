# Install Library Desk

[Back to Library Desk](../README.md) · [Operations and troubleshooting](operations.md)

## Preflight

Choose a method and install only its tools. Git is optional if you download an approved source archive. Extract the archive and work from the directory containing `pom.xml`, `compose.yaml`, and `compose.app.yaml`. For a JAR installation with native MySQL, the working directory needs only the JAR and checksum.

| Tool | When required | Install |
| --- | --- | --- |
| Docker Engine and Compose v2 | Container methods and optional MySQL container | [Linux Engine](https://docs.docker.com/engine/install/), [Compose plugin](https://docs.docker.com/compose/install/linux/), [macOS Desktop](https://docs.docker.com/desktop/setup/install/mac-install/), [Windows Desktop](https://docs.docker.com/desktop/setup/install/windows-install/) |
| Java 25 | JAR or source methods. A JRE is enough for a JAR. | [Eclipse Temurin downloads](https://adoptium.net/temurin/releases/?version=25) |
| Maven 3.9+, Node 22 LTS and npm | Source build or development. Node must be 22.22.0 or later on the 22 LTS line. | [Maven](https://maven.apache.org/install.html), [Node.js](https://nodejs.org/en/download) |
| MySQL 8.4 server and client | Host Java when you choose native MySQL | [MySQL Community Server](https://dev.mysql.com/downloads/mysql/), [installation reference](https://dev.mysql.com/doc/refman/8.4/en/installing.html) |
| OpenSSL | Generating local Docker credentials in Bash | Use the OpenSSL or LibreSSL command from your OS package manager when absent. PowerShell uses its platform cryptographic provider. |

### Working directory, architecture and ports

Linux, Bash:

```bash
pwd
ls -a
uname -sm
df -h .
ss -ltn '( sport = :8086 or sport = :33346 or sport = :5176 )'
```

macOS, Bash:

```bash
pwd
ls -a
uname -sm
df -h .
lsof -nP -iTCP:8086 -iTCP:33346 -iTCP:5176 -sTCP:LISTEN
```

Windows, PowerShell 7.3 or later:

```powershell
Get-Location
Get-ChildItem -Force
[System.Runtime.InteropServices.RuntimeInformation]::OSArchitecture
Get-PSDrive -PSProvider FileSystem
Get-NetTCPConnection -State Listen | Where-Object { $_.LocalPort -in 8086,33346,5176 }
```

Check the files for your method and leave space for dependencies, images, and database data. A listening entry means the port may already be in use. An empty result means the command saw no listener. Permissions and platform networking can limit what the OS reports. Check only 8086 for the app, plus 33346 when using the DB-only Compose file and 5176 when using Vite. Use an unused port if needed. For native MySQL, use its existing server port, usually 3306. Keep unrelated processes running. If you move the app or DB port, update browser URLs, the JDBC URL, and the Vite target accordingly.

### Docker and registry checks

Run these commands in Bash or PowerShell:

```text
docker --version
docker compose version
docker info --format '{{.OSType}}/{{.Architecture}}'
docker manifest inspect --verbose container-registry.oracle.com/mysql/community-server:8.4.13
```

Expect Compose v2 and a running Linux container engine. Start Docker Desktop or Engine if the daemon is unavailable. If access is denied, follow the install guide for your system. An image manifest must cover the architecture of your engine, or you need supported emulation and your own validation. The pinned Oracle MySQL tag used here resolved to an amd64 image. The workflow publishes an amd64 application image when authorized. For Apple Silicon and Windows ARM, prefer a Java 25 runtime and a native or remote MySQL 8.4 server when the container images do not match. x86-64 emulation on your Docker installation is an option to validate separately. If registry checks fail, check DNS, proxy settings, registry access, and the tag.

### Java and source tool checks

For an executable JAR run `java -version` and expect Java 25. For source work run all of these in either shell:

```text
java -version
javac -version
mvn -version
node -v
npm -v
```

Expect Java and `javac` 25, Maven 3.9 or newer using Java 25, and Node 22.22.0 or later on the 22 LTS line with npm. Check `git --version` only if cloning. A clean npm install should resolve the lockfile. If versions differ, set the JDK for this shell before continuing.

Linux, Bash, with an example distribution package path:

```bash
export JAVA_HOME=/usr/lib/jvm/java-25-openjdk-amd64
export PATH="$JAVA_HOME/bin:$PATH"
java -version
```

Locate the actual installation with `ls /usr/lib/jvm` or `command -v java`. For macOS, Bash:

```bash
/usr/libexec/java_home -V
export JAVA_HOME="$(/usr/libexec/java_home -v 25)"
export PATH="$JAVA_HOME/bin:$PATH"
java -version
```

On Windows, PowerShell, find Java through `Get-Command java` or your installer path and substitute the actual directory:

```powershell
$env:JAVA_HOME = 'C:\Program Files\Eclipse Adoptium\jdk-25'
$env:Path = "$env:JAVA_HOME\bin;$env:Path"
java -version
```

### Docker credentials

Use a fresh file for a new installation. `.env.app.example` lists the full-stack key names. `.env.example` lists DB-only keys. These commands create the corresponding file with distinct random passwords and leave existing files intact. To use DB-only Compose, change `.env.app` below to `.env` before running. Keep each file local and accessible only to authorized accounts. An existing MySQL volume still uses the credentials with which it was initialized.

Linux or macOS, Bash:

```bash
command -v openssl
file=.env.app
(
  umask 077
  set -eC
  root_secret=$(openssl rand -hex 24)
  db_secret=$(openssl rand -hex 24)
  printf 'MYSQL_ROOT_PASSWORD=%s\nMYSQL_PASSWORD=%s\n' "$root_secret" "$db_secret" > "$file"
)
```

Windows, PowerShell 7.3 or later:

```powershell
$file = Join-Path (Get-Location).Path '.env.app'
$rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
function New-DbSecret {
    $bytes = New-Object byte[] 24
    $rng.GetBytes($bytes)
    [BitConverter]::ToString($bytes).Replace('-', '').ToLowerInvariant()
}
$stream = [IO.File]::Open($file, [IO.FileMode]::CreateNew)
try {
    $writer = [IO.StreamWriter]::new($stream)
    try {
        $writer.WriteLine("MYSQL_ROOT_PASSWORD=$(New-DbSecret)")
        $writer.WriteLine("MYSQL_PASSWORD=$(New-DbSecret)")
    } finally { $writer.Dispose() }
} finally {
    $stream.Dispose()
    $rng.Dispose()
}
$account = [System.Security.Principal.WindowsIdentity]::GetCurrent().Name
icacls $file /inheritance:r /grant:r "${account}:(F)"
```

Use a directory with restricted permissions before generating the Windows file. If the ACL command fails, restrict access in file properties before use. Compose `config --quiet` returns exit code zero when the file has required values and the model is valid. A subsequent DB health check verifies the actual connection. Avoid rendering the resolved Compose configuration to terminal or logs. Users with Docker daemon access can inspect a container's environment.

### First administrator

Set a unique email address and a new password of at least 12 characters and at most 72 UTF-8 bytes. No default administrator is supplied. Keep the bootstrap password out of the environment file and enter it in the current shell. Confirm both variables are set before starting the app.

Linux or macOS, Bash:

```bash
read -r -p 'Administrator email: ' LMS_ADMIN_EMAIL
read -r -s -p 'Administrator password: ' LMS_ADMIN_PASSWORD
printf '\n'
test -n "$LMS_ADMIN_EMAIL" && test -n "$LMS_ADMIN_PASSWORD"
export LMS_ADMIN_EMAIL LMS_ADMIN_PASSWORD
```

Windows, PowerShell 7.3 or later:

```powershell
$env:LMS_ADMIN_EMAIL = Read-Host 'Administrator email'
$secret = Read-Host 'Administrator password' -AsSecureString
$ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secret)
try { $env:LMS_ADMIN_PASSWORD = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr) }
finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr); $secret.Dispose() }
if (!$env:LMS_ADMIN_EMAIL -or !$env:LMS_ADMIN_PASSWORD) { throw 'Set both bootstrap values.' }
```

The password prompt does not echo input. An email already assigned to a member cannot be used for bootstrap. On startup failure, inspect the message locally and correct the environment. No image rebuild or database reset is needed for a bad bootstrap value.

### First login

Use the URL and port selected for your install. The health endpoint runs a database query. It should return `{"status":"UP"}` after startup and Flyway migrations.

Linux or macOS, Bash:

```bash
curl --fail --silent --show-error http://127.0.0.1:8086/health
```

Windows, PowerShell 7.3 or later:

```powershell
(Invoke-RestMethod -Uri http://127.0.0.1:8086/health).status
```

Open `http://127.0.0.1:8086/`, sign in with your bootstrap credentials, open the empty catalog, and sign out. You can register a separate member account. To test reservations, add a title as an admin, reserve a copy as a member, then cancel and check that availability returns. Keep test records in a disposable installation.

Clear bootstrap values when the first admin is confirmed. Bash uses `unset LMS_ADMIN_EMAIL LMS_ADMIN_PASSWORD`. PowerShell uses `Remove-Item Env:LMS_ADMIN_EMAIL,Env:LMS_ADMIN_PASSWORD -ErrorAction SilentlyContinue`. For Compose, recreate the app service with the same file flags and `up -d --no-deps --force-recreate --no-build --wait app` to remove the variables from the container. The admin stays in MySQL. For a host JAR, stop the process with Ctrl+C before starting without those values. Open a separate terminal for the health check if Java is running in the foreground.

## A. Published image

1. Complete the [Docker preflight](#docker-and-registry-checks) and [port checks](#working-directory-architecture-and-ports). Get the approved Compose file and the exact versioned application image reference from the release publisher. If the image has not been published, use Docker from source. A digest identifies fixed image content.
2. Create `.env.app` using [Docker credentials](#docker-credentials). Add `LIBRARY_DESK_IMAGE` with the verified image reference. Inspect its manifest with `docker manifest inspect --verbose IMAGE_REFERENCE` after substituting the actual reference. Set the [first administrator](#first-administrator).
3. Run in Bash or PowerShell from the Compose directory:

   ```text
   docker compose --env-file .env.app -f compose.app.yaml config --quiet
   docker compose --env-file .env.app -f compose.app.yaml pull
   docker compose --env-file .env.app -f compose.app.yaml up -d --no-build --wait
   docker compose --env-file .env.app -f compose.app.yaml ps
   ```

4. Expect `app` and `db` healthy. The host app port should be on 127.0.0.1. MySQL has no published host port. If pulling fails, confirm the tag and package visibility before trying again. Complete [first login](#first-login).

## B. Docker build from source

1. Check Docker, disk, host port, and registry access. Confirm `Dockerfile`, `compose.app.yaml`, `compose.build.yaml`, and `frontend/package-lock.json` exist. No host Java, Maven, or Node is needed.
2. Create `.env.app` and set the [first administrator](#first-administrator).
3. Build and run from the source root in either shell:

   ```text
   docker compose --env-file .env.app -f compose.app.yaml -f compose.build.yaml config --quiet
   docker compose --env-file .env.app -f compose.app.yaml -f compose.build.yaml build
   docker compose --env-file .env.app -f compose.app.yaml -f compose.build.yaml up -d --no-build --wait
   docker compose --env-file .env.app -f compose.app.yaml -f compose.build.yaml ps
   ```

4. Expect the local image `library-desk:local` and two healthy services. Build failures stop startup. Check the failed stage and retry after fixing registry or dependency access. Complete [first login](#first-login).

Both Compose methods connect to `db:3306` through the Compose network. The Java process binds all interfaces inside its own container. The host port binds loopback. [Operational commands](operations.md) use the same environment and file flags for all subsequent starts.

## C. Executable JAR

1. Check the Java 25 runtime, app port, and [MySQL prerequisites](#database-for-host-java). Download `library-desk-1.0.0.jar` and `SHA256SUMS` from the approved release. If assets have not been published, build from source.
2. Verify the release before use. On Linux run `sha256sum --check SHA256SUMS`. On macOS run `shasum -a 256 -c SHA256SUMS`. On PowerShell:

   ```powershell
   $match = Select-String -Path SHA256SUMS -Pattern '^([0-9a-f]{64})  library-desk-1\.0\.0\.jar$'
   if (!$match -or (Get-FileHash library-desk-1.0.0.jar -Algorithm SHA256).Hash -ne $match.Matches[0].Groups[1].Value) {
       throw 'The release JAR checksum does not match.'
   }
   ```

   Expect an exact checksum match. Download the two version-matched assets again if validation fails.
3. Complete [database setup](#database-for-host-java), [host Java settings](#host-java-settings), and [first administrator](#first-administrator). Run `java -jar library-desk-1.0.0.jar` from the artifact directory. Keep the terminal open.
4. Expect normal startup including Flyway and a listening app. Verify [first login](#first-login).

## D. Manual source build

1. Check JDK 25, Maven, Node, npm, and source files in [preflight](#preflight). Check npm and Maven network access if your machine uses a proxy.
2. From the source root in either shell:

   ```text
   npm --prefix frontend ci
   npm --prefix frontend run lint
   npm --prefix frontend run typecheck
   npm --prefix frontend test
   npm --prefix frontend run build
   mvn -B -ntp clean package
   jar tf target/library-1.0.0.jar
   ```

   Expect successful frontend tests and `BUILD SUCCESS`. Ensure `frontend/dist/index.html` and `frontend/dist/assets/` exist. The JAR listing should show `BOOT-INF/classes/static/index.html` and its hashed CSS, JS, and font assets. A missing frontend is fixed by building Vite before repackaging. Integration tests with MySQL skip unless their disposable connection is configured.
3. Set up [MySQL](#database-for-host-java), [host Java settings](#host-java-settings), and the [first administrator](#first-administrator).
4. From the source root run `java -jar target/library-1.0.0.jar` and leave the terminal open. Verify [first login](#first-login).

### Database for host Java

For Docker MySQL use `compose.yaml`. Create `.env` only for a fresh database. The commands below use a new project and separate volume from the Compose file's default project. If you are maintaining an existing install, use its original project and initialized credentials. Select a free host port via `LMS_MYSQL_PORT` in the environment file. Set the JDBC port to match.

```text
docker compose --env-file .env -f compose.yaml -p library-desk-host config --quiet
docker compose --env-file .env -f compose.yaml -p library-desk-host up -d --wait
docker compose --env-file .env -f compose.yaml -p library-desk-host ps
```

Expect a healthy DB and a loopback mapping to 33346 unless configured otherwise. Flyway creates the application tables when Java starts. For native MySQL, verify the client and authenticate to check the server. Enter the native DB password only at the prompt:

```text
mysql --version
mysql --protocol=TCP -h 127.0.0.1 -P 3306 -u lms_dev -p lms -e "SELECT VERSION(), DATABASE(); SHOW GRANTS"
```

Expect MySQL server version 8.4.x, the intended schema, and permissions scoped to that schema. Choose a unique credential and configure a new schema and a dedicated account through your administrator. This example uses MySQL's generated password syntax. Keep the one-time result private:

```sql
CREATE DATABASE lms CHARACTER SET utf8mb4;
CREATE USER 'lms_dev'@'127.0.0.1' IDENTIFIED BY RANDOM PASSWORD;
GRANT ALL PRIVILEGES ON lms.* TO 'lms_dev'@'127.0.0.1';
```

Use schema-level DDL privileges for Flyway. Restore and upgrade only after backup. If MySQL listening or account verification fails, fix that layer before starting Java.

### Host Java settings

Compose's environment file is read by Compose. Java requires its settings in the process environment. The example below assumes the loopback-only Compose database. Set 3306 for native MySQL if that is its actual port. For remote MySQL verify TLS, trust material and hostname, and use `sslMode=VERIFY_IDENTITY` rather than the local JDBC flags below.

Linux or macOS, Bash:

```bash
export DB_URL='jdbc:mysql://127.0.0.1:33346/lms?sslMode=DISABLED&allowPublicKeyRetrieval=true'
export DB_USER=lms_dev LMS_PORT=8086 LMS_SECURE_COOKIE=false
read -r -s -p 'Application database password: ' DB_PASSWORD
printf '\n'
test -n "$DB_PASSWORD"
export DB_PASSWORD
```

Windows, PowerShell 7.3 or later:

```powershell
$env:DB_URL = 'jdbc:mysql://127.0.0.1:33346/lms?sslMode=DISABLED&allowPublicKeyRetrieval=true'
$env:DB_USER = 'lms_dev'
$env:LMS_PORT = '8086'
$env:LMS_SECURE_COOKIE = 'false'
$secret = Read-Host 'Application database password' -AsSecureString
$ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secret)
try { $env:DB_PASSWORD = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr) }
finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr); $secret.Dispose() }
if (!$env:DB_PASSWORD) { throw 'Set the application database password.' }
```

Use the application account's MySQL password. To give Java the generated Compose password without displaying it, you may derive it from the one `MYSQL_PASSWORD=` line in the env file you generated. Treat env files from other sources as configuration to review, never execute them as scripts. Set the cookie flag to false only for loopback HTTP. Retain Secure cookies when serving over HTTPS.

## E. Development mode

1. Follow [manual source build](#d-manual-source-build) with a disposable database. Start the backend. Check the free Vite port 5176.
2. In another shell, set the proxy only if the API uses a different port. On Bash use `export LMS_API_TARGET=http://127.0.0.1:8086`. On PowerShell use `$env:LMS_API_TARGET = 'http://127.0.0.1:8086'`.
3. Run `npm --prefix frontend run dev` from the source root. Expect Vite on `http://127.0.0.1:5176/`. Check `/health` at that port returns the backend's UP response. Browse through Vite for hot reload. Stop Vite and Java separately with Ctrl+C.

Unit tests are `npm --prefix frontend test` and `mvn -B -ntp test`. To run the MySQL integration suite, provision the disposable schema `lms_verified` and pass `LMS_IT_DB_URL`, `LMS_IT_DB_USER`, and `LMS_IT_DB_PASSWORD`. The suite writes fixture data. Verify that it reports four tests and zero skips for `MysqlInventoryIntegrationTest`.

To run the browser suite, install Chromium with `npx playwright install chromium` from `frontend/`. On Linux install required browser libraries through Playwright's documented `--with-deps` option if needed. Run the app on port 18086 with a fresh catalog and a synthetic admin at an `example.test` address. Export `LMS_E2E_URL=http://127.0.0.1:18086`, `LMS_E2E_ADMIN_EMAIL`, and `LMS_E2E_ADMIN_PASSWORD`. Run `node frontend/test/seed-catalog.mjs`, then `npm --prefix frontend run test:e2e`. The suite creates records. Never direct it to an existing library. Checks on pushes and pull requests build on Linux, macOS, and Windows. The workflow's isolated MySQL and browser job runs on Linux.
