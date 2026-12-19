from cedarpy import is_authorized

POLICIES = """
permit(principal, action, resource)
when {
    context.cost <= context.budget &&
    context.allowedModes.containsAll(context.usedModes)
};
"""


def route_allowed(cost, budget, used_modes, allowed_modes):
    request = {
        "principal": 'Traveller::"guest"',
        "action": 'Action::"recommend"',
        "resource": 'Journey::"candidate"',
        "context": {
            "cost": int(cost),
            "budget": int(budget),
            "usedModes": list(used_modes),
            "allowedModes": list(allowed_modes)
        }
    }

    result = is_authorized(request, POLICIES, [])

    print(
        "Cedar policy decision:",
        "ALLOW" if result.allowed else "DENY"
    )

    return result.allowed