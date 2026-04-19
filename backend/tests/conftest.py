import pytest
import requests
import os
from pathlib import Path
from dotenv import load_dotenv

# Load frontend .env to get EXPO_PUBLIC_BACKEND_URL
frontend_env = Path(__file__).parent.parent.parent / "frontend" / ".env"
if frontend_env.exists():
    load_dotenv(frontend_env)

@pytest.fixture(scope="session")
def base_url():
    """Get base URL from environment"""
    url = os.environ.get('EXPO_PUBLIC_BACKEND_URL')
    if not url:
        raise ValueError("EXPO_PUBLIC_BACKEND_URL not set")
    return url.rstrip('/')

@pytest.fixture(scope="session")
def api_client():
    """Shared requests session"""
    session = requests.Session()
    session.headers.update({"Content-Type": "application/json"})
    return session

@pytest.fixture(scope="session")
def admin_token(base_url, api_client):
    """Login as admin and return token"""
    # Send OTP
    resp = api_client.post(f"{base_url}/api/auth/send-otp", json={
        "phone": "+919999999999",
        "role": "admin"
    })
    assert resp.status_code == 200
    
    # Verify OTP
    resp = api_client.post(f"{base_url}/api/auth/verify-otp", json={
        "phone": "+919999999999",
        "otp": "0000",
        "role": "admin"
    })
    assert resp.status_code == 200
    data = resp.json()
    return data["token"]

@pytest.fixture(scope="session")
def worker_token(base_url, api_client):
    """Login as worker (Ramesh Kumar) and return token"""
    resp = api_client.post(f"{base_url}/api/auth/send-otp", json={
        "phone": "+919111111111",
        "role": "worker"
    })
    assert resp.status_code == 200
    
    resp = api_client.post(f"{base_url}/api/auth/verify-otp", json={
        "phone": "+919111111111",
        "otp": "0000",
        "role": "worker"
    })
    assert resp.status_code == 200
    data = resp.json()
    return data["token"]

@pytest.fixture(scope="session")
def customer_token(base_url, api_client):
    """Login as customer (Aarav Sharma) and return token"""
    resp = api_client.post(f"{base_url}/api/auth/send-otp", json={
        "phone": "+919811111111",
        "role": "customer"
    })
    assert resp.status_code == 200
    
    resp = api_client.post(f"{base_url}/api/auth/verify-otp", json={
        "phone": "+919811111111",
        "otp": "0000",
        "role": "customer"
    })
    assert resp.status_code == 200
    data = resp.json()
    return data["token"]
