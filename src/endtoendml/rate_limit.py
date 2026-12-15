"""Begrenzt, wie viele Anfragen ein Besucher in kurzer Zeit stellen darf."""

import ipaddress
import time
from collections import Counter

from fastapi import Request


def client_key(request: Request) -> str:
    """Gibt die Adresse zurück, unter der ein Besucher gezählt wird."""
    # Auf Cloud Run hängt Google die echte Adresse hinten an. Alles davor kann der
    # Besucher selbst erfunden haben. Lokal fehlt die Angabe.
    forwarded = ",".join(request.headers.getlist("x-forwarded-for"))
    address = forwarded.split(",")[-1].strip()
    if not address:
        address = request.client.host if request.client else ""
    try:
        ip = ipaddress.ip_address(address)
    except ValueError:
        return address
    if ip.version == 6:
        # ein IPv6-Anschluss hat sehr viele Adressen, gleich ist nur die erste Hälfte
        return str(ipaddress.ip_network((int(ip), 64), strict=False))
    return str(ip)


class RateLimiter:
    """Zählt Anfragen je Besucher, nur im Arbeitsspeicher und je Server-Instanz."""

    def __init__(self, max_requests: int, window_seconds: int):
        self.max_requests = max_requests
        self.window_seconds = window_seconds
        self.reset()

    def reset(self) -> None:
        self.window = None
        self.counts = Counter()

    def allow(self, key: str, now: float | None = None) -> bool:
        now = time.monotonic() if now is None else now
        window = int(now // self.window_seconds)
        if window != self.window:
            # neuer Zeitabschnitt: alles vergessen, so bleibt der Speicher klein
            self.window = window
            self.counts.clear()
        self.counts[key] += 1
        return self.counts[key] <= self.max_requests
