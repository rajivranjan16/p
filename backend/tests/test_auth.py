import pytest
import requests

class TestAuth:
    """Authentication endpoint tests"""

    def test_send_otp_admin(self, base_url, api_client):
        """Test sending OTP for admin"""
        response = api_client.post(f"{base_url}/api/auth/send-otp", json={
            "phone": "+919999999999",
            "role": "admin"
        })
        assert response.status_code == 200
        data = response.json()
        assert data["success"] is True
        assert "mock_otp" in data

    def test_send_otp_worker(self, base_url, api_client):
        """Test sending OTP for worker"""
        response = api_client.post(f"{base_url}/api/auth/send-otp", json={
            "phone": "+919111111111",
            "role": "worker"
        })
        assert response.status_code == 200
        data = response.json()
        assert data["success"] is True

    def test_send_otp_customer(self, base_url, api_client):
        """Test sending OTP for customer"""
        response = api_client.post(f"{base_url}/api/auth/send-otp", json={
            "phone": "+919811111111",
            "role": "customer"
        })
        assert response.status_code == 200
        data = response.json()
        assert data["success"] is True

    def test_verify_otp_universal_code(self, base_url, api_client):
        """Test verifying OTP with universal code 0000"""
        # Send OTP first
        api_client.post(f"{base_url}/api/auth/send-otp", json={
            "phone": "+919999999999",
            "role": "admin"
        })
        
        # Verify with universal OTP
        response = api_client.post(f"{base_url}/api/auth/verify-otp", json={
            "phone": "+919999999999",
            "otp": "0000",
            "role": "admin"
        })
        assert response.status_code == 200
        data = response.json()
        assert "token" in data
        assert "user" in data
        assert data["user"]["role"] == "admin"
        assert data["user"]["phone"] == "+919999999999"

    def test_verify_otp_wrong_code(self, base_url, api_client):
        """Test verifying OTP with wrong code"""
        api_client.post(f"{base_url}/api/auth/send-otp", json={
            "phone": "+919811111111",
            "role": "customer"
        })
        
        response = api_client.post(f"{base_url}/api/auth/verify-otp", json={
            "phone": "+919811111111",
            "otp": "9999",
            "role": "customer"
        })
        assert response.status_code == 400

    def test_auth_me(self, base_url, api_client, admin_token):
        """Test /auth/me endpoint"""
        response = api_client.get(
            f"{base_url}/api/auth/me",
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        assert response.status_code == 200
        data = response.json()
        assert data["role"] == "admin"
        assert data["phone"] == "+919999999999"
