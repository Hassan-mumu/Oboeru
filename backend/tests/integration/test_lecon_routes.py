from datetime import datetime, timezone
import uuid
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from models import Lecon, Mot


def _creer_lecon_en_base(
    db_session: Session,
    user_id: uuid.UUID,
    titre: str,
    nb_mots: int = 0,
    date_creation: datetime | None = None,
    format_export: str = "mp3",
    source_import: str = "excel",
    nb_ecoutes: int = 0,
) -> Lecon:
    """Insère une leçon et ses éventuels mots associés dans la base de test."""
    lecon_test = Lecon(
        user_id=user_id,
        titre=titre,
        date_creation=date_creation or datetime.now(timezone.utc),
        format_export=format_export,
        source_import=source_import,
        parametres_audio={},
        parametres_sortie={},
        nb_ecoutes=nb_ecoutes,
    )

    db_session.add(lecon_test)
    db_session.flush()

    for i in range(nb_mots):
        mot = Mot(
            lecon_id=lecon_test.lecon_id,
            mot_source=f"Mot {i}",
            position=i,
        )
        db_session.add(mot)

    db_session.commit()
    return lecon_test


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


def test_lister_lecons_non_authentifie_retourne_401(client: TestClient) -> None:
    """Vérifie qu'un appel à `GET /api/lecons/` sans cookie JWT retourne un code 401."""
    assert client.get("/api/lecons/").status_code == 401


def test_lister_lecons_utilisateur_sans_lecon_retourne_liste_vide(
    client: TestClient,
) -> None:
    """Vérifie qu'un utilisateur connecté ne possédant aucune leçon reçoit un code 200
    et une liste JSON vide (`[]`).
    """
    _inscrire_et_connecter(client)
    response = client.get("/api/lecons/")
    assert response.status_code == 200
    assert response.json() == []


def test_lister_lecons_compte_mots_et_lecon_vide(
    client: TestClient,
    db_session: Session,
) -> None:
    """Vérifie que `GET /api/lecons/` retourne bien les champs du schéma `LeconResume`
    et calcule exactement `nb_mots`, y compris pour une leçon ne contenant aucun mot (`0`).
    """
    user_id = _inscrire_et_connecter(client)

    lecon_1 = _creer_lecon_en_base(
        db_session,
        user_id=user_id,
        titre="lecon_1",
        nb_mots=4,
    )
    _creer_lecon_en_base(
        db_session,
        user_id=user_id,
        titre="lecon_2",
        nb_mots=0,
    )

    response = client.get("/api/lecons/")
    assert response.status_code == 200

    data = response.json()
    assert len(data) == 2

    par_titre = {item["titre"]: item for item in data}
    assert par_titre["lecon_1"]["nb_mots"] == 4
    assert par_titre["lecon_1"]["lecon_id"] == str(lecon_1.lecon_id)
    assert par_titre["lecon_2"]["nb_mots"] == 0

    cles_attendues = {
        "lecon_id",
        "titre",
        "format_export",
        "source_import",
        "nb_ecoutes",
        "nb_mots",
        "date_creation",
        "tags",
    }
    assert set(par_titre["lecon_1"].keys()) == cles_attendues


def test_lister_lecons_tri_chronologique_decroissant(
    client: TestClient,
    db_session: Session,
) -> None:
    """Vérifie que plusieurs leçons créées dans le désordre avec des `date_creation`
    distinctes sont renvoyées de la plus récente à la plus ancienne.
    """
    user_id = _inscrire_et_connecter(client)

    _creer_lecon_en_base(
        db_session,
        user_id=user_id,
        titre="Ancienne",
        date_creation=datetime(2026, 12, 10, 9, 0, tzinfo=timezone.utc),
    )
    _creer_lecon_en_base(
        db_session,
        user_id=user_id,
        titre="Récente",
        date_creation=datetime(2026, 12, 20, 18, 30, tzinfo=timezone.utc),
    )
    _creer_lecon_en_base(
        db_session,
        user_id=user_id,
        titre="Intermédiaire",
        date_creation=datetime(2026, 12, 15, 14, 0, tzinfo=timezone.utc),
    )

    response = client.get("/api/lecons/")
    assert response.status_code == 200

    titres_recus = [item["titre"] for item in response.json()]
    assert titres_recus == ["Récente", "Intermédiaire", "Ancienne"]


def test_lister_lecons_isolation_entre_utilisateurs(
    client: TestClient,
    db_session: Session,
) -> None:
    """Vérifie qu'un utilisateur connecté ne reçoit que ses propres leçons et n'accède
    à aucune leçon appartenant à un autre utilisateur présent en base.
    """
    # Utilisateur B créé en premier avec sa propre leçon
    user_b_id = _inscrire_et_connecter(client, email="bob@oboeru.be")
    lecon_b = _creer_lecon_en_base(
        db_session,
        user_id=user_b_id,
        titre="Leçon privée de Bob",
        nb_mots=2,
    )

    # On vide le cookie de Bob avant de connecter Alice sur le même TestClient
    client.cookies.clear()

    # Utilisateur A connecté avec deux leçons
    user_a_id = _inscrire_et_connecter(client, email="alice@oboeru.be")
    _creer_lecon_en_base(db_session, user_id=user_a_id, titre="Leçon Alice 1")
    _creer_lecon_en_base(db_session, user_id=user_a_id, titre="Leçon Alice 2")

    response = client.get("/api/lecons/")
    assert response.status_code == 200

    data = response.json()
    assert len(data) == 2

    titres_recus = {item["titre"] for item in data}
    ids_recus = {item["lecon_id"] for item in data}

    assert titres_recus == {"Leçon Alice 1", "Leçon Alice 2"}
    assert str(lecon_b.lecon_id) not in ids_recus
    
    
def test_lister_lecons_recherche_insensible_a_la_casse_et_caracteres_speciaux(
    client: TestClient,
    db_session: Session,
) -> None:
    """Vérifie la recherche partielle insensible à la casse, l'échappement du `_`,
    l'ignorance d'une recherche vide/espaces et le retour vide si rien ne correspond.
    """
    user_id = _inscrire_et_connecter(client)

    _creer_lecon_en_base(db_session, user_id=user_id, titre="Vocabulaire Japonais")
    _creer_lecon_en_base(db_session, user_id=user_id, titre="vocab_test")
    _creer_lecon_en_base(db_session, user_id=user_id, titre="Verbes Anglais")

    # Recherche insensible à la casse
    res_japon = client.get("/api/lecons/", params={"search": "japon"})
    assert res_japon.status_code == 200
    assert [item["titre"] for item in res_japon.json()] == ["Vocabulaire Japonais"]

    # Le `_` doit être traité littéralement (ne doit pas matcher "Vocabulaire Japonais")
    res_underscore = client.get("/api/lecons/", params={"search": "VOCAB_"})
    assert res_underscore.status_code == 200
    assert [item["titre"] for item in res_underscore.json()] == ["vocab_test"]

    # Des espaces seuls sont ignorés (toutes les leçons reviennent)
    res_espaces = client.get("/api/lecons/", params={"search": "   "})
    assert res_espaces.status_code == 200
    assert len(res_espaces.json()) == 3

    # Aucune correspondance
    res_vide = client.get("/api/lecons/", params={"search": "introuvable"})
    assert res_vide.status_code == 200
    assert res_vide.json() == []


def test_lister_lecons_filtre_par_format_export(
    client: TestClient,
    db_session: Session,
) -> None:
    """Vérifie le filtrage par format (`mp3` / `mp4`), y compris si la base contient
    un format en majuscules.
    """
    user_id = _inscrire_et_connecter(client)

    _creer_lecon_en_base(
        db_session, user_id=user_id, titre="Audio 1", format_export="mp3"
    )
    _creer_lecon_en_base(
        db_session, user_id=user_id, titre="Audio 2", format_export="MP3"
    )
    _creer_lecon_en_base(
        db_session, user_id=user_id, titre="Vidéo 1", format_export="mp4"
    )

    res_mp3 = client.get("/api/lecons/", params={"format_export": "mp3"})
    assert res_mp3.status_code == 200
    assert {item["titre"] for item in res_mp3.json()} == {"Audio 1", "Audio 2"}

    res_mp4 = client.get("/api/lecons/", params={"format_export": "mp4"})
    assert res_mp4.status_code == 200
    assert [item["titre"] for item in res_mp4.json()] == ["Vidéo 1"]


def test_lister_lecons_tris_dynamiques(
    client: TestClient,
    db_session: Session,
) -> None:
    """Vérifie les trois ordres de tri (`date_desc`, `date_asc`, `titre_asc` insensible
    à la casse) sur un jeu de données produisant trois ordres distincts.
    """
    user_id = _inscrire_et_connecter(client)

    _creer_lecon_en_base(
        db_session,
        user_id=user_id,
        titre="banane",
        date_creation=datetime(2026, 12, 10, 9, 0, tzinfo=timezone.utc),
    )
    _creer_lecon_en_base(
        db_session,
        user_id=user_id,
        titre="zelda",
        date_creation=datetime(2026, 12, 15, 14, 0, tzinfo=timezone.utc),
    )
    _creer_lecon_en_base(
        db_session,
        user_id=user_id,
        titre="Alpha",
        date_creation=datetime(2026, 12, 20, 18, 30, tzinfo=timezone.utc),
    )

    res_desc = client.get("/api/lecons/", params={"sort": "date_desc"})
    assert res_desc.status_code == 200
    assert [item["titre"] for item in res_desc.json()] == ["Alpha", "zelda", "banane"]

    res_asc = client.get("/api/lecons/", params={"sort": "date_asc"})
    assert res_asc.status_code == 200
    assert [item["titre"] for item in res_asc.json()] == ["banane", "zelda", "Alpha"]

    res_titre = client.get("/api/lecons/", params={"sort": "titre_asc"})
    assert res_titre.status_code == 200
    assert [item["titre"] for item in res_titre.json()] == ["Alpha", "banane", "zelda"]


def test_lister_lecons_combinaison_filtres_et_isolation(
    client: TestClient,
    db_session: Session,
) -> None:
    """Vérifie la combinaison simultanée de `search`, `format_export` et `sort`
    tout en garantissant qu'aucune leçon d'un autre utilisateur n'est renvoyée.
    """
    user_b_id = _inscrire_et_connecter(client, email="bob@oboeru.be")
    _creer_lecon_en_base(
        db_session,
        user_id=user_b_id,
        titre="Japonais Privé Bob",
        format_export="mp3",
    )

    client.cookies.clear()

    user_a_id = _inscrire_et_connecter(client, email="alice@oboeru.be")
    _creer_lecon_en_base(
        db_session,
        user_id=user_a_id,
        titre="Japonais B",
        format_export="mp3",
        date_creation=datetime(2026, 12, 10, 9, 0, tzinfo=timezone.utc),
    )
    _creer_lecon_en_base(
        db_session,
        user_id=user_a_id,
        titre="Japonais A",
        format_export="mp3",
        date_creation=datetime(2026, 12, 20, 9, 0, tzinfo=timezone.utc),
    )
    _creer_lecon_en_base(
        db_session,
        user_id=user_a_id,
        titre="Japonais Vidéo",
        format_export="mp4",
        date_creation=datetime(2026, 12, 25, 9, 0, tzinfo=timezone.utc),
    )
    _creer_lecon_en_base(
        db_session,
        user_id=user_a_id,
        titre="Anglais Audio",
        format_export="mp3",
        date_creation=datetime(2026, 12, 22, 9, 0, tzinfo=timezone.utc),
    )

    response = client.get(
        "/api/lecons/",
        params={"search": "japon", "format_export": "mp3", "sort": "titre_asc"},
    )
    assert response.status_code == 200
    assert [item["titre"] for item in response.json()] == ["Japonais A", "Japonais B"]


def test_lister_lecons_parametres_invalides_retourne_422(client: TestClient) -> None:
    """Vérifie que FastAPI rejette les paramètres de requête invalides avec un 422."""
    _inscrire_et_connecter(client)

    assert client.get("/api/lecons/", params={"sort": "inconnu"}).status_code == 422
    assert (
        client.get("/api/lecons/", params={"format_export": "avi"}).status_code == 422
    )
    assert (
        client.get("/api/lecons/", params={"search": "a" * 101}).status_code == 422
    )