"""Per-client rate limiting behind the reverse proxy (change-list item 1)."""

import ipaddress
import re
from pathlib import Path

from fastapi.testclient import TestClient
from tasktrack import main
from tasktrack.config import settings
from uvicorn.middleware.proxy_headers import ProxyHeadersMiddleware

ROOT = Path(__file__).resolve().parents[2]


def failed_login(client, forwarded_for):
    token = client.get("/api/auth/csrf").json()["token"]
    return client.post(
        "/api/auth/login",
        json={"email": "nobody@example.com", "password": "wrong password"},
        headers={
            "Origin": settings().public_origin,
            "X-CSRF-Token": token,
            "X-Forwarded-For": forwarded_for,
        },
    )


def behind_proxy(trusted_hosts):
    # TestClient connects from the literal peer address "testclient".
    return TestClient(ProxyHeadersMiddleware(main.app, trusted_hosts=trusted_hosts))


def test_clients_behind_the_trusted_proxy_get_separate_limits(store, monkeypatch):
    monkeypatch.setattr(settings(), "rate_limit", 2)
    with behind_proxy("testclient") as client:
        assert failed_login(client, "203.0.113.1").status_code == 401
        assert failed_login(client, "203.0.113.1").status_code == 401
        assert failed_login(client, "203.0.113.1").status_code == 429
        # Another client is unaffected by the first one's failures.
        assert failed_login(client, "203.0.113.2").status_code == 401


def test_forwarded_addresses_from_an_untrusted_peer_are_ignored(store, monkeypatch):
    monkeypatch.setattr(settings(), "rate_limit", 2)
    with behind_proxy("127.0.0.1") as client:
        assert failed_login(client, "203.0.113.1").status_code == 401
        assert failed_login(client, "203.0.113.2").status_code == 401
        # A spoofed header can't buy a fresh limit: all three share the peer's bucket.
        assert failed_login(client, "203.0.113.3").status_code == 429


def compose_default(text, pattern):
    match = re.search(pattern + r"\s*\$\{[A-Z_]+:-([^}]+)\}", text)
    assert match, f"compose.yml has no default for {pattern!r}"
    return match.group(1)


def test_compose_trusts_exactly_the_web_proxy_address():
    dockerfile = (ROOT / "infra" / "backend.Dockerfile").read_text()
    assert "--proxy-headers" in dockerfile
    assert "--no-proxy-headers" not in dockerfile

    compose = (ROOT / "compose.yml").read_text()
    trusted = compose_default(compose, r"FORWARDED_ALLOW_IPS:")
    proxy_ip = compose_default(compose, r"ipv4_address:")
    subnet = compose_default(compose, r"- subnet:")
    assert trusted == proxy_ip
    assert ipaddress.ip_address(proxy_ip) in ipaddress.ip_network(subnet)
