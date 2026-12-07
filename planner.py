DAY = 24 * 60
PICKUP = 16 * 60
RECEIVING = 30

# Riya and Bay 2 are available from 10 AM to noon and 1 PM to 5 PM.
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


def recovery_options(west_arrival=720, now=540, locked_routine_start=None):
    options = []

    if locked_routine_start is not None:
        routine_starts = [locked_routine_start]
    else:
        routine_starts = [
            start for start in possible_starts(TODAY_WINDOWS, 60)
            if start >= now
        ]

    for source, part, arrival, cost in OFFERS:
        if source == "West Branch":
            arrival = west_arrival

        option = {
            "source": source,
            "part": part,
            "arrival": arrival,
            "cost": cost,
        }

        if part != "CP-210":
            options.append({
                **option,
                "status": "rejected",
                "reason": "Incompatible part",
            })
            continue

        # Both jobs share the same technician and bay.
        earliest_start = max(now, arrival + RECEIVING)
        candidates = []

        for repair_start in possible_starts(WORKSHOP_WINDOWS, 120):
            if repair_start < earliest_start:
                continue

            repair_end = repair_start + 120

            for routine_start in routine_starts:
                routine_end = routine_start + 60
                if routine_end <= repair_start or routine_start >= repair_end:
                    # Prefer the earliest pump repair, then keep the
                    # routine job in its original slot when possible.
                    candidates.append(
                        (repair_start, routine_start != 780, routine_start)
                    )

        if not candidates:
            options.append({
                **option,
                "status": "rejected",
                "reason": "No workshop slot",
            })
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