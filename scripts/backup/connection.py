"""Write a private libpq environment file; never print database credentials."""
import os
import sys
from urllib.parse import parse_qs, unquote, urlsplit


def connection_environment(raw_url: str, project_ref: str) -> dict[str, str]:
    url = urlsplit(raw_url.strip())
    if url.scheme not in ("postgres", "postgresql") or not url.hostname:
        raise ValueError("invalid database connection")
    user = unquote(url.username or "postgres")
    if url.hostname.endswith(".pooler.supabase.com") and user == "postgres":
        if not project_ref.isalnum():
            raise ValueError("pooler project reference required")
        user = "postgres." + project_ref
    port = url.port or 5432
    mode = parse_qs(url.query).get("sslmode", ["require"])[0]
    if mode not in ("require", "verify-ca", "verify-full"):
        raise ValueError("backup requires TLS")
    result = {
        "PGHOST": url.hostname,
        "PGPORT": str(5432 if port == 6543 else port),
        "PGUSER": user,
        "PGPASSWORD": unquote(url.password or ""),
        "PGDATABASE": unquote(url.path.removeprefix("/")) or "postgres",
        "PGSSLMODE": mode,
        "PGCONNECT_TIMEOUT": "30",
    }
    if any("\n" in value or "\r" in value or "\0" in value for value in result.values()):
        raise ValueError("unsupported connection characters")
    return result


def resolve_database_url(environ: dict[str, str], project_ref: str) -> str:
    raw = (environ.get("DATABASE_URL") or "").strip() or (environ.get("FALLBACK_DATABASE_URL") or "").strip()
    region = (environ.get("SUPABASE_DB_REGION") or "ap-southeast-1").strip() or "ap-southeast-1"
    pooler_host = (environ.get("SUPABASE_DB_POOLER_HOST") or f"aws-1-{region}.pooler.supabase.com").strip()

    if not raw:
        password = (environ.get("SUPABASE_DB_PASSWORD") or "").strip()
        if password and project_ref.isalnum():
            from urllib.parse import quote
            return f"postgresql://postgres.{project_ref}:{quote(password, safe='')}@{pooler_host}:5432/postgres?sslmode=require"
        return ""

    # GitHub Actions ubuntu-latest runners are IPv4-only; direct db.<ref>.supabase.co hosts are IPv6-only.
    if environ.get("GITHUB_ACTIONS") == "true" and project_ref.isalnum():
        parsed = urlsplit(raw)
        if parsed.hostname == f"db.{project_ref}.supabase.co":
            from urllib.parse import quote, urlunsplit
            pw = unquote(parsed.password or "")
            db_name = unquote(parsed.path.removeprefix("/")) or "postgres"
            query = parsed.query or "sslmode=require"
            netloc = f"postgres.{project_ref}:{quote(pw, safe='')}@{pooler_host}:5432"
            return urlunsplit((parsed.scheme, netloc, f"/{db_name}", query, ""))

    return raw


if __name__ == "__main__":
    try:
        ref = os.environ.get("SUPABASE_PROJECT_REF", "").strip()
        resolved_url = resolve_database_url(dict(os.environ), ref)
        values = connection_environment(resolved_url, ref)
        descriptor = os.open(sys.argv[1], os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
        with os.fdopen(descriptor, "w", encoding="utf-8", newline="\n") as file:
            file.write("".join(f"{key}={value}\n" for key, value in values.items()))
    except Exception:
        print("[Backup] invalid connection configuration; details suppressed", file=sys.stderr)
        sys.exit(1)
