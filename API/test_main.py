import unittest
from datetime import date
import os

from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

os.environ["DATABASE_URL"] = "postgresql+psycopg://test:test@localhost:5432/test"

from main import (
    Base,
    ConsumptionRecord,
    InventoryItem,
    Hospital,
    app,
    build_dashboard,
    get_db,
    recommend_transfers,
    seed_demo_data,
)


class SupplyIntelligenceTests(unittest.TestCase):
    def setUp(self) -> None:
        self.engine = create_engine(
            "sqlite://",
            connect_args={"check_same_thread": False},
            poolclass=StaticPool,
        )
        Base.metadata.create_all(self.engine)
        self.session = Session(self.engine)
        seed_demo_data(self.session)

    def tearDown(self) -> None:
        app.dependency_overrides.clear()
        self.session.close()
        self.engine.dispose()

    def api_client(self):
        def override_get_db():
            yield self.session

        app.dependency_overrides[get_db] = override_get_db
        return TestClient(app)

    def test_dashboard_uses_seeded_history_and_identifies_known_risks(self) -> None:
        dashboard = build_dashboard(self.session)

        self.assertEqual(dashboard["metrics"]["hospital_count"], 4)
        self.assertEqual(dashboard["metrics"]["medicine_count"], 5)
        city_paracetamol = next(
            row
            for row in dashboard["stockout_risks"]
            if row["hospital"] == "City General Hospital"
            and row["medicine"] == "Paracetamol"
        )
        self.assertEqual(city_paracetamol["days_until_stockout"], 4)
        self.assertEqual(city_paracetamol["daily_consumption"], 5)
        northside_inventory = next(
            row
            for row in dashboard["inventory"]
            if row["hospital"] == "Northside Hospital"
            and row["medicine"] == "Paracetamol"
        )
        self.assertEqual(northside_inventory["status"], "healthy")
        self.assertEqual(len(northside_inventory["batches"]), 2)
        self.assertIn("manufactured_on", northside_inventory["batches"][0])
        self.assertIn("expires_on", northside_inventory["batches"][0])
        northside_paracetamol = next(
            row
            for row in dashboard["expiry_risks"]
            if row["hospital"] == "Northside Hospital"
            and row["medicine"] == "Paracetamol"
        )
        self.assertEqual(northside_paracetamol["at_risk_quantity"], 40)

    def test_transfer_is_sized_to_surplus_and_usable_batch_stock(self) -> None:
        dashboard = build_dashboard(self.session)
        recommendation = next(
            row
            for row in dashboard["transfer_recommendations"]
            if row["medicine"] == "Paracetamol"
            and row["to_hospital"] == "City General Hospital"
        )

        self.assertEqual(recommendation["from_hospital"], "Northside Hospital")
        self.assertLessEqual(recommendation["recommended_quantity"], recommendation["available_surplus"])
        self.assertLessEqual(
            recommendation["recommended_quantity"],
            recommendation["recipient_daily_consumption"] * (recommendation["batch_days_to_expiry"] - 1),
        )
        self.assertIn("may run short", recommendation["explanation"])

    def test_transfer_recommendation_does_not_change_inventory(self) -> None:
        before = list(self.session.scalars(select(InventoryItem.quantity)))
        items = list(self.session.scalars(select(InventoryItem)))
        recommend_transfers(items, date.today())
        self.session.expire_all()
        after = list(self.session.scalars(select(InventoryItem.quantity)))

        self.assertEqual(after, before)

    def test_consumption_history_is_seeded_for_each_inventory_record(self) -> None:
        item_count = len(list(self.session.scalars(select(InventoryItem.id))))
        record_count = len(list(self.session.scalars(select(ConsumptionRecord.id))))

        self.assertEqual(record_count, item_count * 30)

    def test_api_creates_and_updates_persistent_inventory_data(self) -> None:
        client = self.api_client()
        hospital_response = None
        medicine_response = None
        inventory_response = None
        try:
            hospitals = client.get("/api/hospitals")
            self.assertEqual(hospitals.status_code, 200)
            hospital_response = client.post(
                "/api/hospitals",
                json={"name": "Demo Test Hospital", "city": "Test City"},
            )
            medicine_response = client.post(
                "/api/medicines",
                json={
                    "name": "Demo Test Medicine",
                    "category": "Test",
                    "unit": "packs",
                    "storage_conditions": "Room temperature",
                },
            )
            inventory_response = client.post(
                "/api/inventory",
                json={
                    "hospital_id": hospital_response.json()["id"],
                    "medicine_id": medicine_response.json()["id"],
                    "quantity": 25,
                    "minimum_stock": 5,
                    "daily_consumption": 2,
                    "supplier_lead_time_days": 4,
                },
            )
            self.assertEqual(inventory_response.status_code, 201)
            item_id = inventory_response.json()["id"]

            updated = client.patch(
                f"/api/inventory/{item_id}",
                json={"quantity": 42},
            )
            self.assertEqual(updated.status_code, 200)
            self.assertEqual(updated.json()["quantity"], 42)

            batch = client.post(
                f"/api/inventory/{item_id}/batches",
                json={
                    "batch_number": "TEST-BATCH-1",
                    "manufactured_on": "2026-01-01",
                    "expires_on": "2027-01-01",
                    "quantity": 42,
                },
            )
            consumption = client.post(
                f"/api/inventory/{item_id}/consumption",
                json={"recorded_on": date.today().isoformat(), "quantity_consumed": 8},
            )
            persisted = client.get("/api/inventory")
            dashboard = client.get("/api/dashboard")
        finally:
            client.close()

        self.assertEqual(hospital_response.status_code, 201)
        self.assertEqual(medicine_response.status_code, 201)
        self.assertEqual(batch.status_code, 201)
        self.assertEqual(consumption.status_code, 201)
        saved_item = next(row for row in persisted.json() if row["id"] == item_id)
        self.assertEqual(saved_item["quantity"], 42)
        self.assertEqual(saved_item["batches"][0]["batch_number"], "TEST-BATCH-1")
        forecast_row = next(
            row for row in dashboard.json()["inventory"] if row["id"] == item_id
        )
        self.assertEqual(forecast_row["daily_consumption"], 8)

    def test_inventory_and_dashboard_are_available_without_login(self) -> None:
        client = self.api_client()
        try:
            self.assertEqual(client.get("/api/inventory").status_code, 200)
            self.assertEqual(client.get("/api/dashboard").status_code, 200)
            self.assertEqual(client.post("/api/auth/login").status_code, 404)
        finally:
            client.close()

    def test_transfer_api_returns_recommendations_without_changing_stock(self) -> None:
        before = list(self.session.scalars(select(InventoryItem.quantity)))
        client = self.api_client()
        try:
            transfers = client.get("/api/transfers")
            self.assertEqual(transfers.status_code, 200)
            self.assertTrue(transfers.json())
            self.assertIn("recommended_quantity", transfers.json()[0])
            self.assertEqual(client.post("/api/transfers/1/decision").status_code, 404)
        finally:
            client.close()

        self.assertEqual(
            list(self.session.scalars(select(InventoryItem.quantity))),
            before,
        )


if __name__ == "__main__":
    unittest.main()
