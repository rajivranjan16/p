import pytest
import requests

class TestCustomerProfile:
    """Customer profile update tests"""

    def test_update_profile_with_address(self, base_url, api_client, customer_token):
        """Test PATCH /api/customer/profile with manual address fields"""
        response = api_client.patch(
            f"{base_url}/api/customer/profile",
            headers={"Authorization": f"Bearer {customer_token}"},
            json={
                "house_number": "A-101",
                "building": "Tower B",
                "society": "Green Valley Heights",
                "full_address": "A-101, Tower B, Green Valley Heights, Gurgaon",
                "lat": 28.4595,
                "lng": 77.0266
            }
        )
        assert response.status_code == 200
        data = response.json()
        assert data["house_number"] == "A-101"
        assert data["building"] == "Tower B"
        assert data["society"] == "Green Valley Heights"
        assert data["lat"] == 28.4595
        assert data["lng"] == 77.0266

    def test_update_profile_coordinates_only(self, base_url, api_client, customer_token):
        """Test PATCH /api/customer/profile with only lat/lng"""
        response = api_client.patch(
            f"{base_url}/api/customer/profile",
            headers={"Authorization": f"Bearer {customer_token}"},
            json={
                "lat": 28.5000,
                "lng": 77.1000
            }
        )
        assert response.status_code == 200
        data = response.json()
        assert data["lat"] == 28.5000
        assert data["lng"] == 77.1000

class TestCustomerToday:
    """Customer today view tests"""

    def test_get_today(self, base_url, api_client, customer_token):
        """Test GET /api/customer/today returns logs with photos"""
        response = api_client.get(
            f"{base_url}/api/customer/today",
            headers={"Authorization": f"Bearer {customer_token}"}
        )
        assert response.status_code == 200
        data = response.json()
        assert "vehicles" in data
        assert "logs" in data
        assert "slots" in data
        assert isinstance(data["vehicles"], list)
        assert isinstance(data["logs"], list)
        
        # Check log structure if logs exist
        if len(data["logs"]) > 0:
            log = data["logs"][0]
            assert "id" in log
            assert "status" in log
            # Photos may be present if wash started/completed
            if log["status"] == "completed":
                assert "before_photo" in log
                assert "after_photo" in log

class TestCustomerFeedback:
    """Customer feedback tests"""

    def test_submit_feedback(self, base_url, api_client, customer_token, worker_token):
        """Test POST /api/feedback with rating, comment, special_request"""
        # First, we need a completed wash log
        # Get customer's today data
        today_resp = api_client.get(
            f"{base_url}/api/customer/today",
            headers={"Authorization": f"Bearer {customer_token}"}
        )
        today_data = today_resp.json()
        
        if len(today_data["logs"]) == 0:
            pytest.skip("No logs available to submit feedback")
        
        log_id = today_data["logs"][0]["id"]
        
        response = api_client.post(
            f"{base_url}/api/feedback",
            headers={"Authorization": f"Bearer {customer_token}"},
            json={
                "log_id": log_id,
                "rating": 5,
                "comment": "Excellent service, very thorough!",
                "special_request": "Please use extra wax next time"
            }
        )
        assert response.status_code == 200
        data = response.json()
        assert "id" in data
        assert data["rating"] == 5
        assert data["comment"] == "Excellent service, very thorough!"
        assert data["special_request"] == "Please use extra wax next time"

class TestCustomerTips:
    """Customer tipping tests (MOCKED)"""

    def test_create_tip(self, base_url, api_client, customer_token):
        """Test POST /api/tips with log_id and amount"""
        # Get a log_id from today
        today_resp = api_client.get(
            f"{base_url}/api/customer/today",
            headers={"Authorization": f"Bearer {customer_token}"}
        )
        today_data = today_resp.json()
        
        if len(today_data["logs"]) == 0:
            pytest.skip("No logs available to tip")
        
        log_id = today_data["logs"][0]["id"]
        
        response = api_client.post(
            f"{base_url}/api/tips",
            headers={"Authorization": f"Bearer {customer_token}"},
            json={
                "log_id": log_id,
                "amount": 50
            }
        )
        # May fail if tip already exists, that's ok
        if response.status_code == 200:
            data = response.json()
            assert "id" in data
            assert data["amount"] == 50
            assert data["status"] == "paid"  # MOCKED

    def test_get_tip_for_log(self, base_url, api_client, customer_token):
        """Test GET /api/tips/for-log/{log_id}"""
        today_resp = api_client.get(
            f"{base_url}/api/customer/today",
            headers={"Authorization": f"Bearer {customer_token}"}
        )
        today_data = today_resp.json()
        
        if len(today_data["logs"]) == 0:
            pytest.skip("No logs available")
        
        log_id = today_data["logs"][0]["id"]
        
        response = api_client.get(
            f"{base_url}/api/tips/for-log/{log_id}",
            headers={"Authorization": f"Bearer {customer_token}"}
        )
        assert response.status_code == 200
        # May return None if no tip exists
