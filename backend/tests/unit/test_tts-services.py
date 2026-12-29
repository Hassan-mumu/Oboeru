from pathlib import Path
from unittest.mock import MagicMock

from fastapi.testclient import TestClient

from main import app

client = TestClient(app)


def test_apercu_voix_invalide_retourne_400():
    response = client.get("/api/test-tts", params={"voix": "inconnue", "partie": "source"})
    assert response.status_code == 400
    assert response.json()["detail"] == "Voix non supportée."


def test_apercu_partie_invalide_retourne_400():
    response = client.get("/api/test-tts", params={"voix": "nova", "partie": "autre"})
    assert response.status_code == 400
    assert response.json()["detail"] == "Partie d'aperçu invalide."


def test_apercu_genere_une_fois_puis_utilise_le_cache_disque(tmp_path, monkeypatch):
    monkeypatch.chdir(tmp_path)

    def fake_generer_audio_mot(texte, voix, nom_fichier, sous_dossier="", **kwargs):
        dossier = Path("audio") / sous_dossier
        dossier.mkdir(parents=True, exist_ok=True)
        chemin = dossier / nom_fichier
        chemin.write_bytes(b"ID3-fake-mp3-content")
        return {"succes": True, "chemin": str(chemin)}

    mock_tts = MagicMock(side_effect=fake_generer_audio_mot)
    monkeypatch.setattr("routes.generation.generer_audio_mot", mock_tts)

    # 1er appel : cache vide -> génère le fichier dans audio/previews/
    res1 = client.get("/api/test-tts", params={"voix": "nova", "partie": "source"})
    assert res1.status_code == 200
    assert res1.headers["content-type"].startswith("audio/mpeg")
    assert "max-age=86400" in res1.headers.get("cache-control", "")
    assert res1.content == b"ID3-fake-mp3-content"
    assert mock_tts.call_count == 1

    # 2e appel : fichier déjà en cache -> aucun nouvel appel TTS
    res2 = client.get("/api/test-tts", params={"voix": "nova", "partie": "source"})
    assert res2.status_code == 200
    assert res2.content == b"ID3-fake-mp3-content"
    assert mock_tts.call_count == 1

    # Appel sur l'autre partie -> génère la seconde piste
    res3 = client.get("/api/test-tts", params={"voix": "nova", "partie": "traduction"})
    assert res3.status_code == 200
    assert mock_tts.call_count == 2


def test_apercu_erreur_tts_retourne_500(tmp_path, monkeypatch):
    monkeypatch.chdir(tmp_path)

    mock_tts = MagicMock(
        return_value={"succes": False, "erreur": "Service TTS indisponible"}
    )
    monkeypatch.setattr("routes.generation.generer_audio_mot", mock_tts)

    response = client.get("/api/test-tts", params={"voix": "onyx", "partie": "source"})
    assert response.status_code == 500
    assert response.json()["detail"] == "Service TTS indisponible"