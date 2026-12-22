def test_socle_pret(client, fake_mp3_bytes):
    response = client.get("/docs")
    assert response.status_code == 200
    assert len(fake_mp3_bytes) > 0