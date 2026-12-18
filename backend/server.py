
import json
import math
import re

from http.server import (
    BaseHTTPRequestHandler,
    ThreadingHTTPServer
)

from optimizer import find_journeys


# =====================================
# BUILD JOURNEY RESPONSE
# =====================================

def build_response(data):

    origin = str(data.get("origin", "")).strip()
    destination = str(data.get("destination", "")).strip()

    budget = float(data.get("budget", 0))

    modes = data.get("modes", [])
    priority = data.get("priority", "balanced")
    start_time = data.get("start_time", "08:00")

    if not origin or not destination:
        raise ValueError("Enter both cities.")

    if not math.isfinite(budget) or budget < 0:
        raise ValueError("Enter a valid budget.")

    allowed_modes = {
        "train", "bus", "cab",
        "flight", "metro", "bike"
    }

    if (
        not isinstance(modes, list)
        or not modes
        or any(mode not in allowed_modes for mode in modes)
    ):
        raise ValueError("Select valid transport modes.")

    if priority not in {
        "balanced", "fastest", "cheapest", "comfort"
    }:
        raise ValueError("Invalid priority.")

    if not re.fullmatch(
        r"(?:[01]\d|2[0-3]):[0-5]\d",
        start_time
    ):
        raise ValueError("Invalid departure time.")

    delays = data.get("delays", {})
    cancelled = data.get("cancelled", [])

    if not isinstance(delays, dict):
        raise ValueError("Invalid delay data.")

    if not isinstance(cancelled, list):
        raise ValueError("Invalid cancellation data.")

    if any(
        not isinstance(value, int) or value < 0
        for value in delays.values()
    ):
        raise ValueError("Invalid delay duration.")

    journeys = find_journeys(
        origin=origin,
        destination=destination,
        budget=budget,
        modes=modes,
        priority=priority,
        start_time=start_time,
        delays=delays,
        cancelled=cancelled
    )

    return {
        "success": True,
        "origin": origin,
        "destination": destination,
        "priority": priority,
        "count": len(journeys),
        "journeys": journeys,
        "data_source": "Synthetic demo schedules"
    }


# =====================================
# LOCAL HTTP API
# =====================================

class JourneyHandler(BaseHTTPRequestHandler):

    def send_json(self, data, status=200):

        content = json.dumps(data).encode("utf-8")

        self.send_response(status)

        self.send_header(
            "Content-Type",
            "application/json"
        )

        self.send_header(
            "Content-Length",
            str(len(content))
        )

        origin = self.headers.get("Origin")

        if origin in {
            "http://localhost:8000",
            "http://127.0.0.1:8000"
        }:
            self.send_header(
                "Access-Control-Allow-Origin", origin
            )

        self.send_header(
            "Access-Control-Allow-Methods",
            "GET, POST, OPTIONS"
        )

        self.send_header(
            "Access-Control-Allow-Headers",
            "Content-Type"
        )

        self.end_headers()
        self.wfile.write(content)

    def do_OPTIONS(self):
        self.send_json({"success": True})

    def do_GET(self):

        if self.path == "/health":

            self.send_json({
                "status": "online",
                "service": "JourneyShield API"
            })

        else:
            self.send_json({
                "error": "Endpoint not found"
            }, 404)

    def do_POST(self):

        if self.path != "/api/journeys":
            self.send_json({
                "error": "Endpoint not found"
            }, 404)
            return

        try:

            length = int(
                self.headers.get("Content-Length", 0)
            )

            if not 0 < length <= 16000:
                raise ValueError("Invalid request size.")

            body = self.rfile.read(length)

            data = json.loads(body)

            if not isinstance(data, dict):
                raise ValueError("Expected a JSON object.")

            result = build_response(data)

            self.send_json(result)

        except (ValueError, TypeError) as error:

            self.send_json({
                "success": False,
                "error": str(error)
            }, 400)

        except Exception as error:

            print("Server error:", error)

            self.send_json({
                "success": False,
                "error": "Unable to calculate journeys."
            }, 500)


# =====================================
# START LOCAL SERVER
# =====================================

if __name__ == "__main__":

    server = ThreadingHTTPServer(
        ("127.0.0.1", 8001),
        JourneyHandler
    )

    print("JourneyShield API is running!")
    print("http://127.0.0.1:8001/health")

    server.serve_forever()
