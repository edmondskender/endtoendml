from fastapi import Request

from endtoendml.rate_limit import RateLimiter, client_key


def make_request(*forwarded_for: str) -> Request:
    headers = [(b"x-forwarded-for", value.encode()) for value in forwarded_for]
    return Request({"type": "http", "headers": headers, "client": ("127.0.0.1", 1234)})


def test_limiter_allows_again_in_next_window():
    limiter = RateLimiter(max_requests=1, window_seconds=10)

    assert limiter.allow("a", now=0)
    assert not limiter.allow("a", now=9)
    assert limiter.allow("a", now=10)


def test_client_key():
    assert client_key(make_request()) == "127.0.0.1"
    assert client_key(make_request("1.1.1.1", "203.0.113.5")) == "203.0.113.5"
    # gleicher IPv6-Anschluss, verschiedene Adressen
    assert client_key(make_request("2001:db8::1")) == client_key(
        make_request("2001:db8::2")
    )
