from planner import recovery_options
from fastapi import FastAPI

from shortage import detect_shortages

app = FastAPI(title="BayRelay")


@app.get("/api/shortages")
def get_shortages():
    shortages = detect_shortages(
        on_hand=1,
        reservations={"RO-1041": 1},
        repair_orders=[("RO-1041", 1), ("RO-1042", 1)],
    )

    return [
        {"repair_order": order_id, "part": "CP-210", "missing": count}
        for order_id, count in shortages
    ]

@app.get("/api/recovery-options")
def get_recovery_options():
    return recovery_options()