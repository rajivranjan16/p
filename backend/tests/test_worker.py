import pytest
import requests
import base64
import time

class TestWorkerAvailability:
    """Worker availability toggle tests"""

    def test_get_availability(self, base_url, api_client, worker_token):
        """Test GET /api/worker/availability"""
        response = api_client.get(
            f"{base_url}/api/worker/availability",
            headers={"Authorization": f"Bearer {worker_token}"}
        )
        assert response.status_code == 200
        data = response.json()
        assert "is_active" in data
        assert isinstance(data["is_active"], bool)

    def test_set_availability_inactive(self, base_url, api_client, worker_token):
        """Test PATCH /api/worker/availability to set inactive"""
        response = api_client.patch(
            f"{base_url}/api/worker/availability",
            headers={"Authorization": f"Bearer {worker_token}"},
            json={"is_active": False}
        )
        assert response.status_code == 200
        data = response.json()
        assert data["success"] is True
        assert data["is_active"] is False
        
        # Verify it persisted
        get_resp = api_client.get(
            f"{base_url}/api/worker/availability",
            headers={"Authorization": f"Bearer {worker_token}"}
        )
        assert get_resp.status_code == 200
        assert get_resp.json()["is_active"] is False

    def test_set_availability_active(self, base_url, api_client, worker_token):
        """Test PATCH /api/worker/availability to set active"""
        response = api_client.patch(
            f"{base_url}/api/worker/availability",
            headers={"Authorization": f"Bearer {worker_token}"},
            json={"is_active": True}
        )
        assert response.status_code == 200
        data = response.json()
        assert data["success"] is True
        assert data["is_active"] is True

class TestWorkerRoster:
    """Worker roster tests"""

    def test_get_roster(self, base_url, api_client, worker_token):
        """Test GET /api/worker/roster returns assigned vehicles with details"""
        response = api_client.get(
            f"{base_url}/api/worker/roster",
            headers={"Authorization": f"Bearer {worker_token}"}
        )
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        
        # Check structure if roster has items
        if len(data) > 0:
            item = data[0]
            assert "time_slot" in item
            assert "customer_name" in item
            assert "customer_phone" in item
            assert "customer_lat" in item
            assert "customer_lng" in item
            assert "customer_address" in item
            assert "slot_id" in item

class TestWorkerWashFlow:
    """Worker wash log flow tests"""

    def test_start_wash(self, base_url, api_client, worker_token):
        """Test POST /api/wash-logs/start with before photo"""
        # Get roster to find a vehicle
        roster_resp = api_client.get(
            f"{base_url}/api/worker/roster",
            headers={"Authorization": f"Bearer {worker_token}"}
        )
        assert roster_resp.status_code == 200
        roster = roster_resp.json()
        
        if len(roster) == 0:
            pytest.skip("No vehicles in roster to test")
        
        vehicle_id = roster[0]["id"]
        
        # Create a simple base64 image (1x1 red pixel PNG)
        before_photo = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg=="
        
        response = api_client.post(
            f"{base_url}/api/wash-logs/start",
            headers={"Authorization": f"Bearer {worker_token}"},
            json={
                "vehicle_id": vehicle_id,
                "before_photo": before_photo
            }
        )
        assert response.status_code == 200
        data = response.json()
        assert "id" in data
        assert data["status"] == "in_progress"
        assert data["before_photo"] == before_photo
        return data["id"]  # Return log_id for next test

    def test_complete_wash(self, base_url, api_client, worker_token):
        """Test POST /api/wash-logs/complete with after photo"""
        # First start a wash
        roster_resp = api_client.get(
            f"{base_url}/api/worker/roster",
            headers={"Authorization": f"Bearer {worker_token}"}
        )
        roster = roster_resp.json()
        
        if len(roster) == 0:
            pytest.skip("No vehicles in roster to test")
        
        vehicle_id = roster[0]["id"]
        before_photo = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg=="
        
        start_resp = api_client.post(
            f"{base_url}/api/wash-logs/start",
            headers={"Authorization": f"Bearer {worker_token}"},
            json={"vehicle_id": vehicle_id, "before_photo": before_photo}
        )
        log_id = start_resp.json()["id"]
        
        # Complete the wash
        after_photo = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M/wHwAEBgIApD5fRAAAAABJRU5ErkJggg=="
        
        response = api_client.post(
            f"{base_url}/api/wash-logs/complete",
            headers={"Authorization": f"Bearer {worker_token}"},
            json={
                "log_id": log_id,
                "after_photo": after_photo
            }
        )
        assert response.status_code == 200
        data = response.json()
        assert data["success"] is True
        assert data["status"] == "completed"

class TestWorkerRateCustomer:
    """Worker rating customer tests"""

    def test_rate_customer(self, base_url, api_client, worker_token):
        """Test POST /api/worker/rate-customer"""
        # First complete a wash to get a log_id
        roster_resp = api_client.get(
            f"{base_url}/api/worker/roster",
            headers={"Authorization": f"Bearer {worker_token}"}
        )
        roster = roster_resp.json()
        
        if len(roster) == 0:
            pytest.skip("No vehicles in roster to test")
        
        vehicle_id = roster[0]["id"]
        before_photo = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg=="
        after_photo = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M/wHwAEBgIApD5fRAAAAABJRU5ErkJggg=="
        
        start_resp = api_client.post(
            f"{base_url}/api/wash-logs/start",
            headers={"Authorization": f"Bearer {worker_token}"},
            json={"vehicle_id": vehicle_id, "before_photo": before_photo}
        )
        log_id = start_resp.json()["id"]
        
        api_client.post(
            f"{base_url}/api/wash-logs/complete",
            headers={"Authorization": f"Bearer {worker_token}"},
            json={"log_id": log_id, "after_photo": after_photo}
        )
        
        # Rate the customer
        response = api_client.post(
            f"{base_url}/api/worker/rate-customer",
            headers={"Authorization": f"Bearer {worker_token}"},
            json={
                "log_id": log_id,
                "rating": 5,
                "note": "Great customer, easy access"
            }
        )
        assert response.status_code == 200
        data = response.json()
        assert "id" in data
        assert data["rating"] == 5
        assert data["note"] == "Great customer, easy access"
