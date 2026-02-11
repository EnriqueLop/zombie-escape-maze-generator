#!/usr/bin/env python3
"""Push level catalog to Firestore (local emulator or production)."""

import json
import os
import sys

CATALOG_PATH = os.path.join(os.path.dirname(__file__), "catalog.json")
TIERS = ["beginner", "easy", "medium", "hard", "expert"]
PROJECT_ID = "zombie-escape-online"


def load_catalog():
    with open(CATALOG_PATH) as f:
        return json.load(f)


def ask_counts(catalog):
    print("\nLevels available per tier:")
    for tier in TIERS:
        print(f"  {tier}: {len(catalog[tier])}")

    print()
    counts = {}
    for tier in TIERS:
        available = len(catalog[tier])
        while True:
            raw = input(f"  How many {tier} levels to push? (max {available}) [0]: ").strip()
            if raw == "":
                n = 0
            else:
                try:
                    n = int(raw)
                except ValueError:
                    print("    Enter a number.")
                    continue
            if 0 <= n <= available:
                counts[tier] = n
                break
            print(f"    Must be 0-{available}.")

    total = sum(counts.values())
    if total == 0:
        print("\nNothing to push. Exiting.")
        sys.exit(0)

    print(f"\nWill push {total} levels total:")
    for tier in TIERS:
        if counts[tier] > 0:
            print(f"  {tier}: {counts[tier]}")
    return counts


def ask_target():
    print()
    while True:
        choice = input("Push to (L)ocal emulator or (P)roduction? [L]: ").strip().lower()
        if choice in ("", "l", "local"):
            return "local"
        if choice in ("p", "prod", "production"):
            confirm = input("  Are you sure you want to push to PRODUCTION? (yes/no): ").strip().lower()
            if confirm == "yes":
                return "prod"
            print("  Cancelled. Try again.")
        else:
            print("  Enter L or P.")


def init_firestore(target):
    import firebase_admin
    from firebase_admin import credentials, firestore

    if target == "local":
        os.environ["FIRESTORE_EMULATOR_HOST"] = "localhost:8080"
        app = firebase_admin.initialize_app(options={"projectId": PROJECT_ID})
        print(f"\nConnected to LOCAL emulator (localhost:8080)")
    else:
        # Production: uses application default credentials or service account
        try:
            app = firebase_admin.initialize_app(options={"projectId": PROJECT_ID})
        except Exception:
            app = firebase_admin.initialize_app(
                credentials.ApplicationDefault(),
                {"projectId": PROJECT_ID},
            )
        print(f"\nConnected to PRODUCTION ({PROJECT_ID})")

    return firestore.client()


def push_levels(db, catalog, counts):
    collection = db.collection("levels")
    pushed = 0
    skipped = 0

    for tier in TIERS:
        n = counts[tier]
        if n == 0:
            continue

        levels = catalog[tier][:n]
        for level in levels:
            doc_ref = collection.document(level["id"])

            # Check if already exists
            if doc_ref.get().exists:
                skipped += 1
                continue

            doc_ref.set({
                "id": level["id"],
                "layout": level["layout"],
                "difficulty": level["difficulty"],
                "score": level["score"],
                "steps": level["steps"],
                "traps": level["traps"],
                "criticalTurns": level["criticalTurns"],
                "minBranching": level["minBranching"],
                "avgBranching": level["avgBranching"],
                "marginOfError": level["marginOfError"],
                "threatRatio": level["threatRatio"],
                "threatenedTurns": level["threatenedTurns"],
                "freeTurns": level["freeTurns"],
            })
            pushed += 1

        print(f"  {tier}: pushed {min(n, n - skipped)} / {n}")

    print(f"\nDone: {pushed} pushed, {skipped} skipped (already existed)")


def main():
    print("=== Push Level Catalog to Firestore ===")
    print(f"Project: {PROJECT_ID}")

    catalog = load_catalog()
    counts = ask_counts(catalog)
    target = ask_target()

    db = init_firestore(target)
    push_levels(db, catalog, counts)


if __name__ == "__main__":
    main()
