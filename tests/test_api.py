from fastapi.testclient import TestClient
from main import app

client = TestClient(app)

def test_create_ad_201():
    client.post("/auth/register", json={"username": "t1", "password": "p1"})
    r = client.post("/auth/login", json={"username": "t1", "password": "p1"})
    token = r.json()["access_token"]
    r = client.post("/api/ads", json={"title": "Test", "price": 100},
                    headers={"Authorization": f"Bearer {token}"})
    assert r.status_code == 201

def test_get_ad_404():
    r = client.get("/api/ads/999999")
    assert r.status_code == 404

def test_get_responses_401():
    r = client.get("/api/ads/1/responses")
    assert r.status_code == 401