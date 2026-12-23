#!/usr/bin/env python3
"""Deploy the static site to public_html over FTPS.

    python3 scripts/deploy.py            read-only: list, back up and compare live files
    python3 scripts/deploy.py --upload   back up, then upload new and changed files

Credentials are read from ~/.config/dominicreichl/ftps.env (mode 600, never commit).
Only the files listed in FILES are ever touched; nothing is deleted.
"""
import ftplib
import io
import pathlib
import ssl
import stat
import sys
import time

ENV = pathlib.Path.home() / ".config/dominicreichl/ftps.env"
BACKUPS = pathlib.Path.home() / ".local/share/dominicreichl/backups"
ROOT = pathlib.Path(__file__).resolve().parent.parent
# index.html comes last so it never references files that are not there yet
FILES = [
    *(f"fonts/{p.name}" for p in sorted((ROOT / "fonts").iterdir())),
    "images/portrait.jpg", "styles.css", "script.js", "redirect.js",
    *(str(p.relative_to(ROOT)) for p in sorted((ROOT / "pages").rglob("*.html"))),
    "placeholder.html", "about.html", "home.html", "index.html",
]


def load_env():
    if stat.S_IMODE(ENV.stat().st_mode) & 0o077:
        sys.exit(f"{ENV} is readable by others; run: chmod 600 {ENV}")
    env = dict(l.split("=", 1) for l in ENV.read_text().splitlines() if "=" in l)
    missing = [k for k in ("FTPS_HOST", "FTPS_USER", "FTPS_PASS") if not env.get(k)]
    if missing:
        sys.exit("Missing in ftps.env: " + ", ".join(missing))
    return env


def connect():
    env = load_env()
    # The default context verifies the certificate; ftplib alone would not
    ftp = ftplib.FTP_TLS(context=ssl.create_default_context(), timeout=20)
    ftp.connect(env["FTPS_HOST"], 21)
    try:
        ftp.login(env["FTPS_USER"], env["FTPS_PASS"])
    except ftplib.error_perm as e:
        sys.exit(f"Login refused (code {str(e)[:3]})")
    ftp.prot_p()
    return ftp


def fetch(ftp, path):
    buf = io.BytesIO()
    try:
        ftp.retrbinary(f"RETR {path}", buf.write)
    except ftplib.error_perm as e:
        if str(e).startswith("550"):
            return None
        raise
    return buf.getvalue()


def main():
    upload = sys.argv[1:] == ["--upload"]
    if sys.argv[1:] and not upload:
        sys.exit(__doc__)
    ftp = connect()
    names = set(ftp.nlst())
    print("Logged in. Folder contents:", ", ".join(sorted(names - {".", ".."})))
    if not {"index.html", "home.html"} <= names:
        sys.exit("This does not look like the site's folder; stopping.")

    backup = BACKUPS / time.strftime("%Y%m%d-%H%M%S")
    todo = []
    for f in FILES:
        local, live = (ROOT / f).read_bytes(), fetch(ftp, f)
        if live is not None:
            target = backup / f
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_bytes(live)
        state = "new" if live is None else "same" if live == local else "changed"
        if state != "same":
            todo.append(f)
        print(f"  {state:8}{f}")
    print("Backup:", backup)

    if not upload:
        print(f"Read-only run; {len(todo)} file(s) would be uploaded.")
    else:
        for f in todo:
            folder = f.rpartition("/")[0]
            if folder and folder not in names:
                try:
                    ftp.mkd(folder)
                except ftplib.error_perm:
                    pass  # already exists
            data = (ROOT / f).read_bytes()
            # Upload under a temporary name, then swap, so visitors never get half a file
            ftp.storbinary(f"STOR {f}.new", io.BytesIO(data))
            ftp.rename(f"{f}.new", f)
            if fetch(ftp, f) != data:
                sys.exit(f"Verification failed for {f}; stopping.")
            print("  uploaded", f)
    ftp.quit()


if __name__ == "__main__":
    main()
