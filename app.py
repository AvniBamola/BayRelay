from groq import Groq, GroqError
import json
import sqlite3
from contextlib import closing
from pathlib import Path

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field

from planner import PICKUP, recovery_options
from shortage import detect_shortages

from supplier_ai import router as supplier_ai_router
app = FastAPI(title="BayRelay")
app.include_router(supplier_ai_router)
DB_PATH = Path(__file__).with_name("bayrelay.sqlite")


class ApprovalRequest(BaseModel):
    source: str

class WestDelayRequest(BaseModel):
    arrival: int = Field(ge=0, lt=1440, strict=True)

def open_db():
    db = sqlite3.connect(DB_PATH, timeout=5)
    db.execute("PRAGMA foreign_keys = ON")

    db.execute("""
        CREATE TABLE IF NOT EXISTS approval (
            id INTEGER PRIMARY KEY CHECK (id = 1),
            plan_json TEXT NOT NULL
        )
    """)

    db.execute("""
        CREATE TABLE IF NOT EXISTS disruption (
            id INTEGER PRIMARY KEY CHECK (id = 1),
            previous_plan TEXT NOT NULL
        )
    """)

    db.execute("""
        CREATE TABLE IF NOT EXISTS execution (
            approval_id INTEGER PRIMARY KEY
                REFERENCES approval(id) ON DELETE CASCADE
        )
    """)

    db.commit()
    return db


def current_options(db):
    row = db.execute(
        "SELECT previous_plan FROM disruption WHERE id = 1"
    ).fetchone()

    if row is None:
        return recovery_options()

    event = json.loads(row[0])
    previous = event.get("plan", event)
    routine_start = previous["routine_start"]

    return recovery_options(
        west_arrival=event.get("west_arrival", 840),
        now=630,
        locked_routine_start=routine_start if routine_start <= 630 else None,
    )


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
    with closing(open_db()) as db:
        return current_options(db)


@app.get("/api/approval")
def get_approval():
    with closing(open_db()) as db:
        row = db.execute(
            "SELECT plan_json FROM approval WHERE id = 1"
        ).fetchone()
        return json.loads(row[0]) if row else None


@app.post("/api/approval")
def approve_plan(request: ApprovalRequest):
    with closing(open_db()) as db, db:
        db.execute("BEGIN IMMEDIATE")

        plan = next(
            (p for p in current_options(db) if p["source"] == request.source),
            None,
        )
        if plan is None or plan["status"] != "proposed":
            raise HTTPException(400, "Choose a compatible source with a workshop slot.")
        if plan["late_minutes"] > 0:
            raise HTTPException(409, "This plan misses the agreed pickup time.")

        db.execute(
            "INSERT OR IGNORE INTO approval VALUES (1, ?)",
            (json.dumps(plan),),
        )
        row = db.execute(
            "SELECT plan_json FROM approval WHERE id = 1"
        ).fetchone()
        saved = json.loads(row[0])

        if saved != plan:
            raise HTTPException(409, "This repair already has an approved plan.")

        return saved


@app.post("/api/demo/west-delay")
def simulate_west_delay(request: WestDelayRequest | None = None):
    arrival = request.arrival if request is not None else 840

    with closing(open_db()) as db, db:
        db.execute("BEGIN IMMEDIATE")

        existing = db.execute(
            "SELECT previous_plan FROM disruption WHERE id = 1"
        ).fetchone()
        if existing:
            if json.loads(existing[0]).get("west_arrival", 840) == arrival:
                return {"message": "West courier delay already recorded."}
            raise HTTPException(409, "Reset the demo before applying another delay.")

        row = db.execute(
            "SELECT plan_json FROM approval WHERE id = 1"
        ).fetchone()
        if row is None:
            raise HTTPException(409, "Approve West Branch first.")

        previous = json.loads(row[0])
        if previous["source"] != "West Branch":
            raise HTTPException(409, "Approve West Branch first.")
        if arrival <= previous["arrival"]:
            raise HTTPException(400, "Enter an arrival later than West's approved ETA.")

        event = {"plan": previous, "west_arrival": arrival}
        db.execute("INSERT INTO disruption VALUES (1, ?)", (json.dumps(event),))
        db.execute("DELETE FROM approval WHERE id = 1")

    return {"message": "West arrival updated. Review the revised plan."}

@app.post("/api/demo/reset")
def reset_demo():
    with closing(open_db()) as db, db:
        db.execute("DELETE FROM approval")
        db.execute("DELETE FROM disruption")
    return {"message": "Demo reset."}


class DeliveryRequest(BaseModel):
    source: str
    arrival: int


@app.get("/api/execution")
def get_execution():
    with closing(open_db()) as db:
        row = db.execute("""
            SELECT execution.approval_id
            FROM approval
            LEFT JOIN execution ON execution.approval_id = approval.id
            WHERE approval.id = 1
        """).fetchone()

    if row is None:
        return {"status": "no_approval"}
    if row[0] is None:
        return {"status": "awaiting_request"}
    return {"status": "requested"}


@app.post("/api/execution/delivery-request")
def request_delivery(request: DeliveryRequest):
    with closing(open_db()) as db, db:
        db.execute("BEGIN IMMEDIATE")
        row = db.execute(
            "SELECT plan_json FROM approval WHERE id = 1"
        ).fetchone()
        if row is None:
            raise HTTPException(409, "Approve a recovery plan first.")

        plan = json.loads(row[0])
        if plan["source"] != request.source or plan["arrival"] != request.arrival:
            raise HTTPException(409, "The approved plan changed. Refresh and try again.")

        db.execute("INSERT OR IGNORE INTO execution (approval_id) VALUES (1)")

    return {"status": "requested"}

def customer_time(minutes: int) -> str:
    hour, minute = divmod(minutes, 60)
    return f"{hour % 12 or 12}:{minute:02d} {'AM' if hour < 12 else 'PM'}"    

@app.post("/api/customer-update/draft")
def draft_customer_update():
    with closing(open_db()) as db:
        row = db.execute(
            "SELECT plan_json FROM approval WHERE id = 1"
        ).fetchone()

    if row is None:
        raise HTTPException(409, "Approve a recovery plan first.")

    plan = json.loads(row[0])

    try:
        with Groq(timeout=12.0, max_retries=0) as client:
            reply = client.chat.completions.create(
                model="openai/gpt-oss-20b",
                messages=[
                    {
                        "role": "user",
                        "content": (
                            "Write a friendly one-sentence opening for a text "
                            "to a customer about a parts delay on their coolant "
                            "pump replacement. Omit times, names, prices, and "
                            "promises. Return only the opening sentence."
                        ),
                    }
                ],
            )
    except GroqError as error:
        raise HTTPException(502, "Could not generate the draft. Try again.") from error

    opening = (reply.choices[0].message.content or "").strip() if reply.choices else ""
    if not opening:
        raise HTTPException(502, "The draft came back empty. Try again.")

    ready = customer_time(plan["repair_end"])
    pickup = customer_time(PICKUP)
    return {
        "draft": (
            f"{opening} Your repair is estimated to be ready today at {ready}. "
            f"Your scheduled pickup is at {pickup}."
        )
    }


@app.get("/api/activity")
def get_activity():
    with closing(open_db()) as db:
        delay_json, approval_json, delivery_requested = db.execute("""
            SELECT
                (SELECT previous_plan FROM disruption WHERE id = 1),
                (SELECT plan_json FROM approval WHERE id = 1),
                EXISTS (SELECT 1 FROM execution WHERE approval_id = 1)
        """).fetchone()

    delay = None
    if delay_json:
        event = json.loads(delay_json)
        delay = {
            "occurred_at": 630,
            "previous_plan": event.get("plan", event),
            "new_arrival": event.get("west_arrival", 840),
        }

    return {
        "delay": delay,
        "approved_plan": json.loads(approval_json) if approval_json else None,
        "delivery_requested": bool(delivery_requested),
    }