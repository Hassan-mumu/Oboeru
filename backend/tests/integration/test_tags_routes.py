import uuid
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from models import Lecon, Mot


def _inscrire_et_connecter(
    client: TestClient,
    email: str = "apprenant@oboeru.be",
) -> uuid.UUID:
    res = client.post(
        "/api/auth/register",
        json={
            "email": email,
            "mot_de_passe": "Oboeru2026!",
            "nom_complet": "Apprenant Test",
        },
    )
    assert res.status_code == 201
    return uuid.UUID(res.json()["user_id"])


def _creer_lecon_avec_mot(
    db_session: Session,
    user_id: uuid.UUID,
    titre: str,
) -> tuple[Lecon, Mot]:
    lecon = Lecon(
        user_id=user_id,
        titre=titre,
        format_export="mp3",
        source_import="excel",
        parametres_audio={},
        parametres_sortie={},
    )
    db_session.add(lecon)
    db_session.flush()

    mot = Mot(
        lecon_id=lecon.lecon_id,
        mot_source="Konnichiwa",
        mot_traduction="Bonjour",
        position=0,
    )
    db_session.add(mot)
    db_session.commit()
    return lecon, mot


def test_routes_tags_non_authentifie_retourne_401(client: TestClient) -> None:
    """Vérifie que les routes de tags refusent les appels anonymes (401)."""
    assert client.get("/api/tags/").status_code == 401
    assert client.post("/api/tags/", json={"nom": "JLPT"}).status_code == 401
    assert client.delete(f"/api/tags/{uuid.uuid4()}").status_code == 401


def test_crud_tags_tri_doublon_et_validation(client: TestClient) -> None:
    """Vérifie la création, le nettoyage du nom, le tri alphabétique, le refus
    des doublons (409), la validation (422) et la suppression (204).
    """
    _inscrire_et_connecter(client)

    # Création avec espaces autour du nom et couleur par défaut
    res_1 = client.post("/api/tags/", json={"nom": "  Verbes  "})
    assert res_1.status_code == 201
    tag_verbes = res_1.json()
    assert tag_verbes["nom"] == "Verbes"
    assert tag_verbes["couleur"] == "#2a5b45"

    # Création avec couleur personnalisée
    res_2 = client.post("/api/tags/", json={"nom": "anglais", "couleur": "#1D4ED8"})
    assert res_2.status_code == 201

    # Doublon insensible à la casse -> 409
    res_doublon = client.post("/api/tags/", json={"nom": "VERBES"})
    assert res_doublon.status_code == 409

    # Validations invalides -> 422
    assert client.post("/api/tags/", json={"nom": "   "}).status_code == 422
    assert (
        client.post("/api/tags/", json={"nom": "Test", "couleur": "rouge"}).status_code
        == 422
    )

    # Listage trié par nom insensible à la casse
    res_liste = client.get("/api/tags/")
    assert res_liste.status_code == 200
    assert [t["nom"] for t in res_liste.json()] == ["anglais", "Verbes"]

    # Suppression -> 204 puis 404 si on recommence
    assert client.delete(f"/api/tags/{tag_verbes['tag_id']}").status_code == 204
    assert client.delete(f"/api/tags/{tag_verbes['tag_id']}").status_code == 404
    assert [t["nom"] for t in client.get("/api/tags/").json()] == ["anglais"]


def test_tags_isolation_entre_utilisateurs(client: TestClient) -> None:
    """Vérifie qu'un utilisateur ne voit pas et ne peut pas supprimer le tag d'un autre,
    et peut créer un tag portant le même nom.
    """
    _inscrire_et_connecter(client, email="bob@oboeru.be")
    tag_bob = client.post("/api/tags/", json={"nom": "JLPT N5"}).json()

    client.cookies.clear()
    _inscrire_et_connecter(client, email="alice@oboeru.be")

    # Alice ne voit pas le tag de Bob
    assert client.get("/api/tags/").json() == []

    # Alice ne peut pas supprimer le tag de Bob
    assert client.delete(f"/api/tags/{tag_bob['tag_id']}").status_code == 404

    # Alice peut créer son propre tag "JLPT N5" sans conflit 409
    res_alice = client.post("/api/tags/", json={"nom": "JLPT N5"})
    assert res_alice.status_code == 201


def test_assignation_tags_lecon_filtrage_et_suppression_cascade(
    client: TestClient,
    db_session: Session,
) -> None:
    """Vérifie PUT /api/lecons/{id}/tags, le filtre GET /api/lecons/?tag_id=...,
    le retrait complet via [] et la suppression d'un tag sans supprimer la leçon.
    """
    user_id = _inscrire_et_connecter(client)
    lecon_1, _ = _creer_lecon_avec_mot(db_session, user_id, "Japonais N5")
    lecon_2, _ = _creer_lecon_avec_mot(db_session, user_id, "Anglais Pro")

    tag_z = client.post("/api/tags/", json={"nom": "Zelda"}).json()
    tag_a = client.post("/api/tags/", json={"nom": "Audio"}).json()

    # Assignation de 2 tags sur lecon_1 -> renvoyés triés par nom
    res_put = client.put(
        f"/api/lecons/{lecon_1.lecon_id}/tags",
        json={"tags_id": [tag_z["tag_id"], tag_a["tag_id"]]},
    )
    assert res_put.status_code == 200
    assert [t["nom"] for t in res_put.json()] == ["Audio", "Zelda"]

    # Filtrage sur GET /api/lecons/?tag_id=...
    res_filtre = client.get("/api/lecons/", params={"tag_id": tag_a["tag_id"]})
    assert res_filtre.status_code == 200
    data = res_filtre.json()
    assert len(data) == 1
    assert data[0]["titre"] == "Japonais N5"
    assert [t["nom"] for t in data[0]["tags"]] == ["Audio", "Zelda"]

    # Suppression d'un tag -> retiré de la leçon sans supprimer la leçon
    assert client.delete(f"/api/tags/{tag_a['tag_id']}").status_code == 204
    res_lecons = client.get("/api/lecons/")
    assert len(res_lecons.json()) == 2
    par_titre = {item["titre"]: item for item in res_lecons.json()}
    assert [t["nom"] for t in par_titre["Japonais N5"]["tags"]] == ["Zelda"]
    assert par_titre["Anglais Pro"]["tags"] == []

    # Retrait de tous les tags via liste vide
    res_vide = client.put(
        f"/api/lecons/{lecon_1.lecon_id}/tags",
        json={"tags_id": []},
    )
    assert res_vide.status_code == 200
    assert res_vide.json() == []


def test_assignation_tags_mot_et_securite_inter_utilisateurs(
    client: TestClient,
    db_session: Session,
) -> None:
    """Vérifie PUT /api/lecons/{lecon_id}/mots/{mot_id}/tags et bloque toute
    assignation croisée entre utilisateurs ou entre leçons.
    """
    user_b_id = _inscrire_et_connecter(client, email="bob@oboeru.be")
    lecon_bob, mot_bob = _creer_lecon_avec_mot(db_session, user_b_id, "Leçon Bob")
    tag_bob = client.post("/api/tags/", json={"nom": "Tag Bob"}).json()

    client.cookies.clear()

    user_a_id = _inscrire_et_connecter(client, email="alice@oboeru.be")
    lecon_a1, mot_a1 = _creer_lecon_avec_mot(db_session, user_a_id, "Leçon Alice 1")
    lecon_a2, _ = _creer_lecon_avec_mot(db_session, user_a_id, "Leçon Alice 2")
    tag_a = client.post("/api/tags/", json={"nom": "Difficile"}).json()

    # Succès sur son propre mot et son propre tag
    res_ok = client.put(
        f"/api/lecons/{lecon_a1.lecon_id}/mots/{mot_a1.mot_id}/tags",
        json={"tags_id": [tag_a["tag_id"]]},
    )
    assert res_ok.status_code == 200
    assert [t["nom"] for t in res_ok.json()] == ["Difficile"]

    # Refus si le tag appartient à Bob -> 404
    assert (
        client.put(
            f"/api/lecons/{lecon_a1.lecon_id}/tags",
            json={"tags_id": [tag_bob["tag_id"]]},
        ).status_code
        == 404
    )

    # Refus si la leçon ou le mot appartient à Bob -> 404
    assert (
        client.put(
            f"/api/lecons/{lecon_bob.lecon_id}/tags",
            json={"tags_id": [tag_a["tag_id"]]},
        ).status_code
        == 404
    )
    assert (
        client.put(
            f"/api/lecons/{lecon_bob.lecon_id}/mots/{mot_bob.mot_id}/tags",
            json={"tags_id": [tag_a["tag_id"]]},
        ).status_code
        == 404
    )

    # Refus si mot_a1 est appelé sous lecon_a2 (incohérence leçon/mot) -> 404
    assert (
        client.put(
            f"/api/lecons/{lecon_a2.lecon_id}/mots/{mot_a1.mot_id}/tags",
            json={"tags_id": [tag_a["tag_id"]]},
        ).status_code
        == 404
    )