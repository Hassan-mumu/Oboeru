from datetime import datetime, timezone
import uuid
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from models import Lecon, Mot
from models.apprentissage import Progression, Revision, SessionApprentissage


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


def _creer_lecon_avec_mots(
    db_session: Session,
    user_id: uuid.UUID,
    titre: str = "Leçon Japonais",
    nb_mots: int = 2,
) -> tuple[Lecon, list[Mot]]:
    lecon = Lecon(
        user_id=user_id,
        titre=titre,
        date_creation=datetime.now(timezone.utc).replace(tzinfo=None),
        format_export="mp3",
        source_import="excel",
        parametres_audio={},
        parametres_sortie={},
        nb_ecoutes=0,
    )
    db_session.add(lecon)
    db_session.flush()

    mots = []
    for i in range(nb_mots):
        mot = Mot(
            lecon_id=lecon.lecon_id,
            mot_source=f"Mot {i}",
            mot_traduction=f"Trad {i}",
            position=i,
        )
        db_session.add(mot)
        mots.append(mot)

    db_session.commit()
    return lecon, mots


def test_sauvegarder_session_non_authentifie_retourne_401(client: TestClient):
    response = client.post(
        f"/api/lecons/{uuid.uuid4()}/sessions",
        json={"duree_ecoute_secondes": 30, "revisions": []},
    )
    assert response.status_code == 401


def test_sauvegarder_session_active_cree_revisions_progressions_et_incremente_ecoutes(
    client: TestClient,
    db_session: Session,
):
    user_id = _inscrire_et_connecter(client)
    lecon, mots = _creer_lecon_avec_mots(db_session, user_id, nb_mots=2)

    response = client.post(
        f"/api/lecons/{lecon.lecon_id}/sessions",
        json={
            "sens_revision": "trad_vers_source",
            "duree_ecoute_secondes": 120,
            "revisions": [
                {"mot_id": str(mots[0].mot_id), "est_correct": True},
                {"mot_id": str(mots[1].mot_id), "est_correct": False},
            ],
        },
    )

    assert response.status_code == 201
    data = response.json()
    assert data["lecon_id"] == str(lecon.lecon_id)
    assert data["mode"] == "actif"
    assert data["sens_revision"] == "trad_vers_source"
    assert data["nb_revisions"] == 2
    assert data["nb_correctes"] == 1
    assert data["nb_ecoutes"] == 1

    # Vérification de la durée persistée (date_fin - date_debut == 120s)
    date_debut = datetime.fromisoformat(data["date_debut"])
    date_fin = datetime.fromisoformat(data["date_fin"])
    assert (date_fin - date_debut).total_seconds() == 120

    # Vérification directe en base
    assert db_session.query(SessionApprentissage).count() == 1
    assert db_session.query(Revision).count() == 2

    prog_ok = (
        db_session.query(Progression)
        .filter_by(user_id=user_id, mot_id=mots[0].mot_id)
        .one()
    )
    assert prog_ok.repetitions == 1
    assert prog_ok.intervalle_jours == 1
    assert prog_ok.pourcentage == 2.6

    prog_ko = (
        db_session.query(Progression)
        .filter_by(user_id=user_id, mot_id=mots[1].mot_id)
        .one()
    )
    assert prog_ko.repetitions == 0
    assert prog_ko.intervalle_jours == 1
    assert prog_ko.pourcentage == 2.3


def test_deux_sessions_consecutives_mettent_a_jour_progression_sans_doublon(
    client: TestClient,
    db_session: Session,
):
    user_id = _inscrire_et_connecter(client)
    lecon, mots = _creer_lecon_avec_mots(db_session, user_id, nb_mots=1)
    mot_id = str(mots[0].mot_id)

    res1 = client.post(
        f"/api/lecons/{lecon.lecon_id}/sessions",
        json={"duree_ecoute_secondes": 45, "revisions": [{"mot_id": mot_id, "est_correct": True}]},
    )
    assert res1.status_code == 201

    res2 = client.post(
        f"/api/lecons/{lecon.lecon_id}/sessions",
        json={"duree_ecoute_secondes": 30, "revisions": [{"mot_id": mot_id, "est_correct": True}]},
    )
    assert res2.status_code == 201
    assert res2.json()["nb_ecoutes"] == 2

    # Toujours 1 seule ligne Progression pour (user_id, mot_id), passée à repetitions=2 / 6 jours
    progressions = db_session.query(Progression).all()
    assert len(progressions) == 1
    assert progressions[0].repetitions == 2
    assert progressions[0].intervalle_jours == 6
    assert progressions[0].pourcentage == 2.7
    assert db_session.query(Revision).count() == 2


def test_sauvegarder_session_passive_sans_revisions(
    client: TestClient,
    db_session: Session,
):
    user_id = _inscrire_et_connecter(client)
    lecon, _ = _creer_lecon_avec_mots(db_session, user_id, nb_mots=2)

    response = client.post(
        f"/api/lecons/{lecon.lecon_id}/sessions",
        json={"duree_ecoute_secondes": 90, "revisions": []},
    )

    assert response.status_code == 201
    data = response.json()
    assert data["mode"] == "passif"
    assert data["nb_revisions"] == 0
    assert data["nb_correctes"] == 0
    assert data["nb_ecoutes"] == 1

    assert db_session.query(SessionApprentissage).count() == 1
    assert db_session.query(Revision).count() == 0
    assert db_session.query(Progression).count() == 0


def test_sauvegarder_session_rejetee_si_lecon_autre_utilisateur_ou_mot_externe(
    client: TestClient,
    db_session: Session,
):
    user_a = _inscrire_et_connecter(client, email="alice@oboeru.be")
    lecon_a, mots_a = _creer_lecon_avec_mots(db_session, user_a, titre="Leçon Alice", nb_mots=1)
    lecon_a2, mots_a2 = _creer_lecon_avec_mots(db_session, user_a, titre="Autre Leçon", nb_mots=1)

    # Mot appartenant à une autre leçon -> 404
    res_mot_externe = client.post(
        f"/api/lecons/{lecon_a.lecon_id}/sessions",
        json={
            "duree_ecoute_secondes": 20,
            "revisions": [{"mot_id": str(mots_a2[0].mot_id), "est_correct": True}],
        },
    )
    assert res_mot_externe.status_code == 404

    # Connexion en tant qu'un autre utilisateur -> leçon d'Alice inaccessible (404)
    _inscrire_et_connecter(client, email="bob@oboeru.be")
    res_autre_user = client.post(
        f"/api/lecons/{lecon_a.lecon_id}/sessions",
        json={
            "duree_ecoute_secondes": 20,
            "revisions": [{"mot_id": str(mots_a[0].mot_id), "est_correct": True}],
        },
    )
    assert res_autre_user.status_code == 404
    assert db_session.query(SessionApprentissage).count() == 0


def test_sauvegarder_session_invalide_retourne_422(
    client: TestClient,
    db_session: Session,
):
    user_id = _inscrire_et_connecter(client)
    lecon, mots = _creer_lecon_avec_mots(db_session, user_id, nb_mots=1)
    mot_id = str(mots[0].mot_id)

    # Session totalement vide (0s + 0 révisions)
    res_vide = client.post(
        f"/api/lecons/{lecon.lecon_id}/sessions",
        json={"duree_ecoute_secondes": 0, "revisions": []},
    )
    assert res_vide.status_code == 422

    # Doublon de mot_id dans revisions
    res_doublon = client.post(
        f"/api/lecons/{lecon.lecon_id}/sessions",
        json={
            "duree_ecoute_secondes": 15,
            "revisions": [
                {"mot_id": mot_id, "est_correct": True},
                {"mot_id": mot_id, "est_correct": False},
            ],
        },
    )
    assert res_doublon.status_code == 422
    
def test_sauvegarder_session_mode_ecrit_persiste_texte_saisi(
    client: TestClient,
    db_session: Session,
):
    user_id = _inscrire_et_connecter(client)
    lecon, mots = _creer_lecon_avec_mots(db_session, user_id, nb_mots=2)

    response = client.post(
        f"/api/lecons/{lecon.lecon_id}/sessions",
        json={
            "sens_revision": "source_vers_trad",
            "duree_ecoute_secondes": 75,
            "revisions": [
                {
                    "mot_id": str(mots[0].mot_id),
                    "est_correct": True,
                    "texte_saisi": "Trad 0",
                },
                {
                    "mot_id": str(mots[1].mot_id),
                    "est_correct": False,
                    "texte_saisi": "",
                },
            ],
        },
    )

    assert response.status_code == 201
    data = response.json()
    assert data["mode"] == "ecrit"
    assert data["nb_revisions"] == 2
    assert data["nb_correctes"] == 1

    revisions_en_base = {
        r.mot_id: r for r in db_session.query(Revision).all()
    }
    assert revisions_en_base[mots[0].mot_id].texte_saisi == "Trad 0"
    assert revisions_en_base[mots[1].mot_id].texte_saisi == ""