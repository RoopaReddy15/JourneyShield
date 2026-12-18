
import json
from pathlib import Path
from collections import defaultdict


# =====================================
# LOAD TRANSPORT DATA
# =====================================

DATA_FILE = (
    Path(__file__).resolve().parents[1]
    / "data"
    / "routes.json"
)


def load_routes():
    with open(DATA_FILE, encoding="utf-8") as file:
        return json.load(file)["routes"]


# =====================================
# TIME UTILITIES
# =====================================

def to_minutes(time):
    hours, minutes = map(int, time.split(":"))
    return hours * 60 + minutes


def format_time(minutes):
    day, remaining = divmod(minutes, 1440)
    hours, mins = divmod(remaining, 60)

    time = f"{hours:02d}:{mins:02d}"

    if day:
        return f"Day {day + 1}, {time}"

    return time


def next_departure(departure, earliest):
    scheduled = to_minutes(departure)

    # Demo services repeat daily.

    while scheduled < earliest:
        scheduled += 1440

    return scheduled


def normalize_city(city):
    return city.split(",")[0].strip().casefold()


# =====================================
# CREATE TRANSPORT GRAPH
# =====================================

def create_graph(routes):
    graph = defaultdict(list)

    for route in routes:
        origin = normalize_city(route["from"])
        graph[origin].append(route)

    return graph


# =====================================
# ROUTE SEARCH
# =====================================

def find_journeys(
    origin,
    destination,
    budget,
    modes,
    priority="balanced",
    start_time="08:00",
    delays=None,
    cancelled=None
):

    delays = delays or {}
    cancelled = set(cancelled or [])

    graph = create_graph(load_routes())

    origin = normalize_city(origin)
    destination = normalize_city(destination)

    start = to_minutes(start_time)

    results = []

    def search(
        city,
        current_time,
        total_cost,
        path,
        visited
    ):

        # Destination reached.

        if city == destination and path:

            elapsed = current_time - start

            comfort = sum(
                leg["comfort"] for leg in path
            ) / len(path)

            results.append({
                "legs": path.copy(),
                "total_cost": total_cost,
                "total_minutes": elapsed,
                "transfers": len(path) - 1,
                "comfort": round(comfort, 2),
                "arrival": format_time(current_time),
                "overnight": current_time >= 1440,
                "data_source": "Synthetic demo schedules"
            })

            return

        # Limit search complexity.

        if len(path) >= 4:
            return

        for route in graph.get(city, []):

            # Respect selected modes.

            if route["mode"] not in modes:
                continue

            # Ignore cancelled services.

            if route["id"] in cancelled:
                continue

            next_city = normalize_city(route["to"])

            # Prevent cycles.

            if next_city in visited:
                continue

            new_cost = total_cost + route["cost"]

            # Respect maximum budget.

            if new_cost > budget:
                continue

            # Assume a 20-minute transfer buffer.

            transfer_buffer = 20 if path else 0

            earliest = current_time + transfer_buffer

            departure = next_departure(
                route["departure"],
                earliest
            )

            delay = max(0, delays.get(route["id"], 0))

            arrival = (
                departure
                + route["duration_min"]
                + delay
            )

            # Limit demo journeys to 36 hours.

            if arrival - start > 2160:
                continue

            leg = {
                **route,
                "departure_actual": format_time(departure),
                "arrival_actual": format_time(arrival),
                "delay_minutes": delay,
                "waiting_minutes": departure - current_time
            }

            search(
                next_city,
                arrival,
                new_cost,
                path + [leg],
                visited | {next_city}
            )

    # Start graph traversal.

    search(
        origin,
        start,
        0,
        [],
        {origin}
    )

    # =================================
    # PERSONALIZED RANKING
    # =================================

    if priority == "fastest":

        results.sort(key=lambda r: (
            r["total_minutes"],
            r["total_cost"]
        ))

    elif priority == "cheapest":

        results.sort(key=lambda r: (
            r["total_cost"],
            r["total_minutes"]
        ))

    elif priority == "comfort":

        results.sort(key=lambda r: (
            -r["comfort"],
            r["transfers"],
            r["total_minutes"]
        ))

    else:

        # Weighted ranking:
        # Time 45%, cost 40%,
        # transfers 10%, comfort 5%
        # with illustrative normalization.

        def score(route):

            return (
                0.45 * (route["total_minutes"] / 720)
                + 0.40 * (
                    route["total_cost"] / max(budget, 1)
                )
                + 0.10 * route["transfers"]
                + 0.05 * (
                    (5 - route["comfort"]) / 4
                )
            )

        results.sort(key=score)

    return results[:5]


# =====================================
# TERMINAL DEMONSTRATION
# =====================================

def show_results(title, journeys):

    print("\n" + "=" * 45)
    print(title)
    print("=" * 45)

    if not journeys:
        print("No feasible journey in this demo dataset.")
        return

    for number, journey in enumerate(journeys, 1):

        print(f"\nOption {number}")

        for leg in journey["legs"]:

            print(
                f'{leg["from"]} -> {leg["to"]}'
                f' | {leg["mode"].upper()}'
                f' | {leg["departure_actual"]}'
                f' -> {leg["arrival_actual"]}'
            )

        print(f'Cost: INR {journey["total_cost"]}')
        print(f'Time: {journey["total_minutes"]} minutes')
        print(f'Transfers: {journey["transfers"]}')
        print(f'Arrival: {journey["arrival"]}')


if __name__ == "__main__":

    normal = find_journeys(
        "Kadapa",
        "Hyderabad",
        2000,
        ["train", "bus", "cab"],
        priority="fastest"
    )

    show_results("NORMAL JOURNEY", normal)

    disrupted = find_journeys(
        "Kadapa",
        "Hyderabad",
        2000,
        ["train", "bus", "cab"],
        priority="fastest",
        delays={"T01": 90}
    )

    show_results(
        "JOURNEY AFTER SIMULATED 90-MINUTE DELAY",
        disrupted
    )
