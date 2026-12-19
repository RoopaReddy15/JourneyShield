"""Shared JSON API for the development server and AWS Lambda."""
from .optimizer import plan, CITIES, MODES

def handle(method, path, body=None):
    if method=="GET" and path=="/health":
        return 200,{"status":"online","service":"JourneyShield API"}
    if method=="GET" and path=="/api/network":
        return 200,{"cities":CITIES,"modes":sorted(MODES)}
    if method=="POST" and path=="/api/journeys":
        try:
            return 200,plan(body)
        except (ValueError,TypeError) as exc:
            return 400,{"error":str(exc)}
    return 404,{"error":"Not found"}
