def detect_shortages(on_hand, reservations, repair_orders):
    free_stock = on_hand - sum(reservations.values())
    shortages = []

    for order_id, required in repair_orders:
        reserved = reservations.get(order_id, 0)
        still_needed = max(0, required - reserved)

        allocated = min(still_needed, free_stock)
        free_stock -= allocated

        missing = still_needed - allocated
        if missing:
            shortages.append((order_id, missing))

    return shortages


if __name__ == "__main__":
    reservations = {"RO-1041": 1}
    repair_orders = [("RO-1041", 1), ("RO-1042", 1)]

    for order_id, missing in detect_shortages(1, reservations, repair_orders):
        print(f"{order_id} is short by {missing} coolant pump.")