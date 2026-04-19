import pytest
import requests

class TestAdminTimeSlots:
    """Admin time slot management tests"""

    def test_get_time_slots(self, base_url, api_client, admin_token):
        """Test GET /api/admin/time-slots"""
        response = api_client.get(
            f"{base_url}/api/admin/time-slots",
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        assert response.status_code == 200
        data = response.json()
        assert "time_slots" in data
        assert "default_slots" in data
        assert isinstance(data["time_slots"], list)

    def test_add_time_slot(self, base_url, api_client, admin_token):
        """Test POST /api/admin/time-slots to add new slot"""
        response = api_client.post(
            f"{base_url}/api/admin/time-slots",
            headers={"Authorization": f"Bearer {admin_token}"},
            json={"time_slot": "20:00"}
        )
        assert response.status_code == 200
        data = response.json()
        assert data["success"] is True
        assert "20:00" in data["time_slots"]

    def test_delete_time_slot(self, base_url, api_client, admin_token):
        """Test DELETE /api/admin/time-slots/{time_slot}"""
        # First add a slot
        api_client.post(
            f"{base_url}/api/admin/time-slots",
            headers={"Authorization": f"Bearer {admin_token}"},
            json={"time_slot": "21:00"}
        )
        
        # Delete it
        response = api_client.delete(
            f"{base_url}/api/admin/time-slots/21:00",
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        assert response.status_code == 200
        data = response.json()
        assert data["success"] is True

class TestAdminSlots:
    """Admin slot management tests"""

    def test_get_slots(self, base_url, api_client, admin_token):
        """Test GET /api/admin/slots with date filter"""
        from datetime import datetime
        today = datetime.now().strftime("%Y-%m-%d")
        
        response = api_client.get(
            f"{base_url}/api/admin/slots?date={today}",
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        
        # Check structure if slots exist
        if len(data) > 0:
            slot = data[0]
            assert "id" in slot
            assert "date" in slot
            assert "time_slot" in slot
            assert "customer" in slot
            assert "vehicle" in slot

    def test_allocate_worker_to_slot(self, base_url, api_client, admin_token):
        """Test PATCH /api/admin/slots/allocate to assign worker"""
        from datetime import datetime
        today = datetime.now().strftime("%Y-%m-%d")
        
        # Get today's slots
        slots_resp = api_client.get(
            f"{base_url}/api/admin/slots?date={today}",
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        slots = slots_resp.json()
        
        if len(slots) == 0:
            pytest.skip("No slots available to allocate")
        
        slot_id = slots[0]["id"]
        
        # Get workers
        workers_resp = api_client.get(
            f"{base_url}/api/admin/workers",
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        workers = workers_resp.json()
        
        if len(workers) == 0:
            pytest.skip("No workers available")
        
        worker_id = workers[0]["id"]
        
        response = api_client.patch(
            f"{base_url}/api/admin/slots/allocate",
            headers={"Authorization": f"Bearer {admin_token}"},
            json={
                "slot_id": slot_id,
                "worker_id": worker_id
            }
        )
        assert response.status_code == 200
        data = response.json()
        assert data["success"] is True

class TestAdminFeedback:
    """Admin feedback management tests"""

    def test_get_all_feedback(self, base_url, api_client, admin_token):
        """Test GET /api/admin/feedback"""
        response = api_client.get(
            f"{base_url}/api/admin/feedback",
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        
        # Check structure if feedback exists
        if len(data) > 0:
            fb = data[0]
            assert "id" in fb
            assert "rating" in fb
            assert "customer" in fb
            assert "worker" in fb

    def test_reply_to_feedback(self, base_url, api_client, admin_token):
        """Test PATCH /api/admin/feedback/{id}/reply"""
        # Get feedback list
        fb_resp = api_client.get(
            f"{base_url}/api/admin/feedback",
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        feedbacks = fb_resp.json()
        
        if len(feedbacks) == 0:
            pytest.skip("No feedback available to reply")
        
        feedback_id = feedbacks[0]["id"]
        
        response = api_client.patch(
            f"{base_url}/api/admin/feedback/{feedback_id}/reply",
            headers={"Authorization": f"Bearer {admin_token}"},
            json={"reply": "Thank you for your feedback! We'll address this."}
        )
        assert response.status_code == 200
        data = response.json()
        assert data["success"] is True

class TestAdminRatings:
    """Admin ratings monitoring tests"""

    def test_get_worker_ratings(self, base_url, api_client, admin_token):
        """Test GET /api/admin/worker-ratings (customers rating workers)"""
        response = api_client.get(
            f"{base_url}/api/admin/worker-ratings",
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        
        # Check structure if ratings exist
        if len(data) > 0:
            rating = data[0]
            assert "worker_id" in rating
            assert "worker_name" in rating
            assert "avg_rating" in rating
            assert "rating_count" in rating

    def test_get_customer_ratings(self, base_url, api_client, admin_token):
        """Test GET /api/admin/customer-ratings (workers rating customers)"""
        response = api_client.get(
            f"{base_url}/api/admin/customer-ratings",
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        
        # Check structure if ratings exist
        if len(data) > 0:
            rating = data[0]
            assert "customer_id" in rating
            assert "customer_name" in rating
            assert "avg_rating" in rating
            assert "rating_count" in rating

class TestAdminStats:
    """Admin statistics tests"""

    def test_get_stats(self, base_url, api_client, admin_token):
        """Test GET /api/admin/stats"""
        response = api_client.get(
            f"{base_url}/api/admin/stats",
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        assert response.status_code == 200
        data = response.json()
        assert "total_customers" in data
        assert "total_workers" in data
        assert "active_subs" in data
        assert "todays_slots" in data
        assert "completed_today" in data
        assert "revenue" in data

    def test_get_workers(self, base_url, api_client, admin_token):
        """Test GET /api/admin/workers"""
        response = api_client.get(
            f"{base_url}/api/admin/workers",
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        assert len(data) >= 2  # At least 2 seeded workers
        
        worker = data[0]
        assert "id" in worker
        assert "name" in worker
        assert "phone" in worker
        assert "societies" in worker

    def test_get_customers(self, base_url, api_client, admin_token):
        """Test GET /api/admin/customers"""
        response = api_client.get(
            f"{base_url}/api/admin/customers",
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        assert len(data) >= 5  # At least 5 seeded customers

    def test_get_complaints(self, base_url, api_client, admin_token):
        """Test GET /api/admin/complaints"""
        response = api_client.get(
            f"{base_url}/api/admin/complaints",
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
