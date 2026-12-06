DAY = 24 * 60
PICKUP = 16 * 60
RECEIVING = 30

# Riya and Bay 2 are available 10–12 and 1–5 on both demo days.
TODAY_WINDOWS = [(600, 720), (780, 1020)]
WORKSHOP_WINDOWS = TODAY_WINDOWS + [
    (start + DAY, end + DAY) for start, end in TODAY_WINDOWS
]

# Source, part number, arrival in minutes, delivery cost in rupees.
OFFERS = [
    ("West Branch", "CP-210", 720, 500),
    ("East Branch", "CP-210", 780, 900),
    ("QuickSupply", "CP-211", 600, 300),
    ("Original supplier", "CP-210", DAY + 540, 100),
]


def possible_starts(windows, duration):
    for opening, closing in windows:
        yield from range(opening, closing - duration + 1, 15)


def recovery_options():
    options = []

    for source, part, arrival, cost in OFFERS:
        option = {"source": source, "part": part, "arrival": arrival, "cost": cost}
        if part != "CP-210":
            options.append({**option, "status": "rejected", "reason": "Incompatible part"})
            continue

        # The pump repair and flexible routine service share the same bay and technician.
        candidates = []
        for repair_start in possible_starts(WORKSHOP_WINDOWS, 120):
            if repair_start < arrival + RECEIVING:
                continue

            repair_end = repair_start + 120
            for routine_start in possible_starts(TODAY_WINDOWS, 60):
                if routine_start + 60 <= repair_start or routine_start >= repair_end:
                    candidates.append((repair_start, routine_start != 780, routine_start))

        if not candidates:
            options.append({**option, "status": "rejected", "reason": "No workshop slot"})
            continue

        repair_start, _, routine_start = min(candidates)
        repair_end = repair_start + 120
        options.append({
            **option,
            "status": "proposed",
            "repair_start": repair_start,
            "repair_end": repair_end,
            "routine_start": routine_start,
            "late_minutes": max(0, repair_end - PICKUP),
        })

    return options