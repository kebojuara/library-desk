"""Check every saved image layer before publishing a Library Desk image."""
import argparse
import hashlib
import io
import json
from pathlib import Path, PurePosixPath
import re
import shutil
import tarfile
import zipfile

SECRET = re.compile(
    rb"-----BEGIN ([A-Z ]*PRIVATE KEY)-----\r?\n[A-Za-z0-9+/=\r\n]{64,}-----END \1-----"
    rb"|\b(?:gh[pousr]_[0-9A-Za-z]{30,}|github_pat_[0-9A-Za-z_]{48,}|AKIA[A-Z0-9]{16})\b"
)
PRIVATE_PATH = re.compile(
    r"(^|/)(\.git|\.env(?:\..*)?|.*\.env(?:\..*)?|\.npmrc|\.netrc|"
    r"id_rsa|id_ed25519|test-classes|application-test\.properties|"
    r"[^/]+\.(?:dump|sql\.gz|sqlite[0-9]*|hprof))(/|$)"
)
APP_ROOT = "opt/library-desk/"
REQUIRED_FILES = {APP_ROOT + "library-desk.jar", APP_ROOT + "THIRD_PARTY_NOTICES"}
LICENSE_FILE = APP_ROOT + "LICENSE"
APP_JAR_FILES = {
    "BOOT-INF/classes/static/index.html",
    "BOOT-INF/classes/static/favicon.svg",
    "BOOT-INF/classes/application.properties",
    "META-INF/THIRD_PARTY_NOTICES",
}
# Ubuntu embeds these published GnuTLS self-test vectors in its shared library.
# Source: https://github.com/gnutls/gnutls/blob/3.8.3/lib/crypto-selftests-pk.c
GNUTLS_VECTORS = {
    "a4d138d7ef9748464117b44fb9c0a4b5b85a1599a127d02690abaa96d03c16e6",
    "fa0b06a72461ec0a963dcfccb8d5b61bd88a6074fc7271573bff68ab86b8c1af",
    "ef237ea8db4f2ae9ee100e8ced96d29b5dceb0e6a948443e6b8a00b1791f9ec9",
    "91ea1699ff6b1a34b4a1d500a9c75a808441e47b9ea68da6fb0195e01ce1dc61",
    "7c4c63ee462e0e700cd9e29c8e0f730b3f1b484c4abdd83f1e69fcd477c061fa",
    "d039c8119a029ab9f9c83c04d67002d887b6bc6026c4264402ab27cdf24cf138",
}


def require(condition, message):
    if not condition:
        raise ValueError(message)


def check_bytes(data, label, allow_vectors=False):
    for match in SECRET.finditer(data):
        if allow_vectors and hashlib.sha256(match[0]).hexdigest() in GNUTLS_VECTORS:
            continue
        raise ValueError(f"Possible credential in {label} (value redacted)")


def check_path(raw):
    check_bytes(raw.encode(), "archive member name")
    path = PurePosixPath(raw)
    require(not path.is_absolute() and ".." not in path.parts, f"Unsafe archive path: {raw}")
    require(not PRIVATE_PATH.search(str(path)), f"Unexpected archive path: {path}")
    return str(path)


def check_jar(data, destination, depth=0, top=True):
    require(depth <= 8, "Unexpected depth in nested archive")
    with zipfile.ZipFile(io.BytesIO(data)) as jar:
        names = set(jar.namelist())
        if top:
            require(APP_JAR_FILES <= names, "The application JAR lacks required resources")
            require(any(name.startswith("BOOT-INF/classes/static/assets/inter-variable-")
                        and name.endswith(".woff2") for name in names), "Local font missing")
            require(not any(name.endswith(".js.map") for name in names), "Unexpected source map")
        members = 0
        for entry in jar.infolist():
            name = check_path(entry.filename)
            if entry.is_dir():
                continue
            content = jar.read(entry)
            check_bytes(content, name)
            members += 1
            if name.endswith((".jar", ".zip", ".war")):
                members += check_jar(content, destination / (name + ".contents"), depth + 1, top=False)
            else:
                output = destination / name
                output.parent.mkdir(parents=True, exist_ok=True)
                output.write_bytes(content)
    return members


def check_image(archive, args):
    manifests = json.load(archive.extractfile("manifest.json"))
    require(len(manifests) == 1, "Expected one tagged application image")
    manifest = manifests[0]
    data = archive.extractfile(manifest["Config"]).read()
    check_bytes(data, "image configuration")
    (args.output / "image-config.json").write_bytes(data)
    image = json.loads(data)
    config = image["config"]
    labels = config.get("Labels", {})
    require((image["os"], image["architecture"]) == ("linux", "amd64"), "Unexpected image platform")
    require(config["User"] == "10001:10001", "Runtime must use the configured non-root identity")
    require(config["Entrypoint"] == ["java", "-jar", "/opt/library-desk/library-desk.jar"], "Unexpected entrypoint")
    require("8086/tcp" in config.get("ExposedPorts", {}), "App port is missing")
    require("/health" in " ".join(config.get("Healthcheck", {}).get("Test", [])), "Healthcheck is missing")
    require(not config.get("Volumes"), "Application image declares an unexpected volume")
    for key, expected in {"version": args.version, "source": args.source, "revision": args.revision}.items():
        if expected:
            require(labels.get(f"org.opencontainers.image.{key}") == expected, f"Incorrect OCI {key} label")
    for entry in config.get("Env", []):
        key = entry.split("=", 1)[0]
        require(not re.search(r"(PASSWORD|SECRET|TOKEN|PRIVATE_KEY|CREDENTIAL|^DB_)", key, re.I),
                f"Unexpected runtime variable in image config: {key}")

    files = set()
    for index, blob in enumerate(manifest["Layers"], start=1):
        members = 0
        with tarfile.open(fileobj=archive.extractfile(blob), mode="r|*") as layer:
            for entry in layer:
                path = check_path(entry.name)
                require(not path.startswith(("var/lib/mysql/", "root/.m2/", "build/")),
                        f"Unexpected runtime file: {path}")
                if path.startswith(APP_ROOT) and not entry.isdir():
                    require(entry.isfile() and path in REQUIRED_FILES | {LICENSE_FILE},
                            f"Unexpected application-layer file: {path}")
                    files.add(path)
                if not entry.isfile():
                    continue
                members += 1
                if path.endswith((".jar", ".zip", ".war")):
                    data = layer.extractfile(entry).read()
                    check_bytes(data, path)
                    members += check_jar(data, args.output / f"layer-{index}" / (path + ".contents"),
                                         top=path == APP_ROOT + "library-desk.jar")
                else:
                    with layer.extractfile(entry) as stream:
                        data = stream.read()
                    check_bytes(data, path, bool(re.fullmatch(r"usr/lib/[^/]+/libgnutls\.so\.[0-9.]+", path)))
                    if path in files:
                        (args.output / PurePosixPath(path).name).write_bytes(data)
        print(f"Layer {index}: {members} regular files and nested archive members scanned")
    require(REQUIRED_FILES <= files, "Application files missing from the image")
    metadata_paths = list(args.output.glob(f"layer-*/{APP_ROOT}library-desk.jar.contents/META-INF"))
    require(len(metadata_paths) == 1, "Expected one packaged application JAR")
    notice = args.output / "THIRD_PARTY_NOTICES"
    require(notice.read_bytes() == (metadata_paths[0] / notice.name).read_bytes(),
            "The image and JAR notices differ")
    if args.require_license:
        require(LICENSE_FILE in files, "Approved application license missing from image")
        require(labels.get("org.opencontainers.image.licenses") == "MIT", "Incorrect OCI license label")
        require(labels.get("io.github.kebojuara.library-desk.license.scope") == "application",
                "OCI license scope must identify the application")
        license_file = metadata_paths[0] / "LICENSE"
        require(license_file.is_file() and license_file.read_bytes() == (args.output / "LICENSE").read_bytes(),
                "Approved application license missing or different in the JAR")
    print("Image configuration, all layers, and nested archives passed.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archive", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--version", required=True)
    parser.add_argument("--source")
    parser.add_argument("--revision")
    parser.add_argument("--require-license", action="store_true")
    args = parser.parse_args()
    args.output.mkdir(parents=True, exist_ok=False)
    try:
        with tarfile.open(args.archive) as archive:
            check_image(archive, args)
    except (OSError, ValueError, tarfile.TarError, zipfile.BadZipFile) as error:
        shutil.rmtree(args.output)
        parser.exit(1, f"Image audit failed: {error}\n")


if __name__ == "__main__":
    main()
