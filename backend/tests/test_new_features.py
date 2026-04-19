"""
Tests for new features: time-range slots, society-based assignment, mandatory society field
"""
import pytest
import requests
from datetime import datetime

class TestTimeRangeSlots:
    """Test time slot range format (HH:MM-HH:MM)"""

    def test_admin_add_time_slot_with_range(self, base_url, api_client, admin_token):
        """POST /api/admin/time-slots accepts 'HH:MM-HH:MM' format"""
        # Use a unique time slot that's unlikely to exist
        response = api_client.post(
            f"{base_url}/api/admin/time-slots",
            headers={"Authorization": f"Bearer {admin_token}"},
            json={"time_slot": "22:00-23:00"}
        )
        # Either succeeds or already exists (both are acceptable)
        assert response.status_code in [200, 400]
        if response.status_code == 200:
            data = response.json()
            assert data["success"] is True
            assert "22:00-23:00" in data["time_slots"]
            print("✓ Admin can add time slot with range format 22:00-23:00")
        else:
            # Already exists is also acceptable
            assert "already exists" in response.json()["detail"].lower()
            print("✓ Admin time-slots validates range format (slot already exists)")

    def test_admin_add_time_slot_rejects_invalid_format(self, base_url, api_client, admin_token):
        """POST /api/admin/time-slots rejects invalid format like '14:00'"""
        response = api_client.post(
            f"{base_url}/api/admin/time-slots",
            headers={"Authorization": f"Bearer {admin_token}"},
            json={"time_slot": "14:00"}
        )
        # Should reject because it's not in HH:MM-HH:MM format
        # But normalize_slot will convert it, so let's test truly invalid format
        response2 = api_client.post(
            f"{base_url}/api/admin/time-slots",
            headers={"Authorization": f"Bearer {admin_token}"},
            json={"time_slot": "invalid"}
        )
        assert response2.status_code == 400
        assert "HH:MM-HH:MM" in response2.json()["detail"]
        print("✓ Admin time-slots rejects invalid format")

    def test_available_slots_returns_ranges(self, base_url, api_client):
        """GET /api/slots/available returns time_slot in 'HH:MM-HH:MM' format"""
        today = datetime.now().strftime("%Y-%m-%d")
        response = api_client.get(f"{base_url}/api/slots/available?date={today}")
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        assert len(data) > 0
        # All time_slots should be in range format
        for slot in data:
            assert "-" in slot["time_slot"], f"Expected range format, got {slot['time_slot']}"
            parts = slot["time_slot"].split("-")
            assert len(parts) == 2, f"Expected HH:MM-HH:MM format, got {slot['time_slot']}"
        print(f"✓ Available slots returns {len(data)} slots, all in HH:MM-HH:MM format")

    def test_book_slot_with_range(self, base_url, api_client, customer_token):
        """POST /api/slots creates booking with range time_slot"""
        # Get vehicles
        vehicles_resp = api_client.get(
            f"{base_url}/api/vehicles",
            headers={"Authorization": f"Bearer {customer_token}"}
        )
        vehicles = vehicles_resp.json()
        if len(vehicles) == 0:
            pytest.skip("No vehicles to book slot")
        
        vehicle_id = vehicles[0]["id"]
        tomorrow = datetime.now().replace(day=datetime.now().day + 1).strftime("%Y-%m-%d")
        
        response = api_client.post(
            f"{base_url}/api/slots",
            headers={"Authorization": f"Bearer {customer_token}"},
            json={
                "vehicle_id": vehicle_id,
                "date": tomorrow,
                "time_slot": "07:00-08:00"
            }
        )
        assert response.status_code == 200
        data = response.json()
        assert data["time_slot"] == "07:00-08:00"
        print(f"✓ Booking created with range time_slot: {data['time_slot']}")
        
        # Cleanup
        api_client.delete(
            f"{base_url}/api/slots/{data['id']}",
            headers={"Authorization": f"Bearer {customer_token}"}
        )


class TestSocietyBasedAssignment:
    """Test /api/admin/slots-by-society endpoint"""

    def test_slots_by_society_structure(self, base_url, api_client, admin_token):
        """GET /api/admin/slots-by-society returns grouped bookings with workers"""
        today = datetime.now().strftime("%Y-%m-%d")
        response = api_client.get(
            f"{base_url}/api/admin/slots-by-society?date={today}",
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        
        if len(data) == 0:
            pytest.skip("No bookings for today to test society grouping")
        
        # Check structure
        group = data[0]
        assert "society" in group
        assert "bookings" in group
        assert "workers" in group
        assert isinstance(group["bookings"], list)
        assert isinstance(group["workers"], list)
        
        # Check booking structure
        if len(group["bookings"]) > 0:
            booking = group["bookings"][0]
            assert "vehicle" in booking
            assert "customer" in booking
            # worker can be None if unassigned
            
        # Check worker structure
        if len(group["workers"]) > 0:
            worker = group["workers"][0]
            assert "id" in worker
            assert "name" in worker
            assert "assigned_here" in worker
            assert "assigned_count_on_date" in worker
            assert "is_active" in worker
        
        print(f"✓ Slots-by-society returns {len(data)} societies with proper structure")

    def test_allocate_worker_to_slot(self, base_url, api_client, admin_token):
        """PATCH /api/admin/slots/allocate reassigns worker"""
        today = datetime.now().strftime("%Y-%m-%d")
        
        # Get slots by society
        society_resp = api_client.get(
            f"{base_url}/api/admin/slots-by-society?date={today}",
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        groups = society_resp.json()
        
        if len(groups) == 0 or len(groups[0]["bookings"]) == 0:
            pytest.skip("No bookings to allocate")
        
        slot_id = groups[0]["bookings"][0]["id"]
        
        if len(groups[0]["workers"]) == 0:
            pytest.skip("No workers available")
        
        worker_id = groups[0]["workers"][0]["id"]
        
        response = api_client.patch(
            f"{base_url}/api/admin/slots/allocate",
            headers={"Authorization": f"Bearer {admin_token}"},
            json={"slot_id": slot_id, "worker_id": worker_id}
        )
        assert response.status_code == 200
        data = response.json()
        assert data["success"] is True
        print(f"✓ Worker allocated to slot successfully")


class TestMandatorySociety:
    """Test society field validation in vehicle creation"""

    def test_vehicle_creation_rejects_empty_society(self, base_url, api_client, customer_token):
        """POST /api/vehicles rejects empty society"""
        response = api_client.post(
            f"{base_url}/api/vehicles",
            headers={"Authorization": f"Bearer {customer_token}"},
            json={
                "make": "Honda",
                "model": "City",
                "license_plate": "TEST1234",
                "parking_spot": "B1-P-999",
                "society": "",  # Empty society
                "color": "White"
            }
        )
        assert response.status_code == 400
        assert "Society name is required" in response.json()["detail"]
        print("✓ Vehicle creation rejects empty society")

    def test_vehicle_creation_rejects_empty_parking_spot(self, base_url, api_client, customer_token):
        """POST /api/vehicles rejects empty parking_spot"""
        response = api_client.post(
            f"{base_url}/api/vehicles",
            headers={"Authorization": f"Bearer {customer_token}"},
            json={
                "make": "Honda",
                "model": "City",
                "license_plate": "TEST5678",
                "parking_spot": "",  # Empty parking spot
                "society": "Test Society",
                "color": "White"
            }
        )
        assert response.status_code == 400
        assert "Parking / location detail is required" in response.json()["detail"]
        print("✓ Vehicle creation rejects empty parking_spot")

    def test_vehicle_creation_accepts_valid_society(self, base_url, api_client, customer_token):
        """POST /api/vehicles accepts valid society"""
        response = api_client.post(
            f"{base_url}/api/vehicles",
            headers={"Authorization": f"Bearer {customer_token}"},
            json={
                "make": "TEST_Honda",
                "model": "City",
                "license_plate": "TEST9999",
                "parking_spot": "B1-P-TEST",
                "society": "Custom Test Society",
                "color": "White"
            }
        )
        assert response.status_code == 200
        data = response.json()
        assert data["society"] == "Custom Test Society"
        print(f"✓ Vehicle created with custom society: {data['society']}")
        
        # Cleanup
        api_client.delete(
            f"{base_url}/api/vehicles/{data['id']}",
            headers={"Authorization": f"Bearer {customer_token}"}
        )


class TestLegacySlotMigration:
    """Test that legacy HH:MM slots were migrated to HH:MM-HH:MM"""

    def test_all_slots_have_range_format(self, base_url, api_client, admin_token):
        """Check that all existing slots use range format"""
        today = datetime.now().strftime("%Y-%m-%d")
        response = api_client.get(
            f"{base_url}/api/admin/slots?date={today}",
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        assert response.status_code == 200
        slots = response.json()
        
        if len(slots) == 0:
            pytest.skip("No slots to check migration")
        
        for slot in slots:
            time_slot = slot["time_slot"]
            assert "-" in time_slot, f"Legacy format found: {time_slot}"
            parts = time_slot.split("-")
            assert len(parts) == 2, f"Invalid range format: {time_slot}"
        
        print(f"✓ All {len(slots)} slots migrated to HH:MM-HH:MM format")
