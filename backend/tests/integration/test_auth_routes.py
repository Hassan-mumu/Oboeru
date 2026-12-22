from datetime import datetime, timedelta, timezone

import jwt
import pytest
import uuid

from models import Utilisateur
from services.auth_services import COOKIE_NAME, JWT_ALGORITHM, JWT_SECRET_KEY
from schemas.auth import UserResponse

MDP_VALIDE = "Oboeru2026!"


def _inscrire_utilisateur(
    client,
    email: str = "alice@oboeru.be",
    mot_de_passe: str = MDP_VALIDE,
    nom_complet: str = "Alice Dupont",
):
    """Helper local pour créer un compte via l'API (pose automatiquement le cookie sur `client`)."""
    return client.post(
        "/api/auth/register",
        json={
            "email": email,
            "mot_de_passe": mot_de_passe,
            "nom_complet": nom_complet,
        },
    )


# =====================================================================
# 1. INSCRIPTION — POST /api/auth/register (US-101)
# =====================================================================

def test_register_succes_normalise_email_hache_mdp_et_pose_cookie_httponly(client, db_session):
    res = _inscrire_utilisateur(
        client,
        email="  Alice.Dupont@OBOERU.BE  ",
        mot_de_passe=MDP_VALIDE,
        nom_complet="Alice Dupont",
    )

    assert res.status_code == 201
    data = res.json()
    assert data["email"] == "alice.dupont@oboeru.be"
    assert data["nom_complet"] == "Alice Dupont"
    assert data["role"] == "apprenant"
    # Le mot de passe (clair ou haché) ne doit jamais fuiter dans la réponse JSON
    assert "mot_de_passe" not in data

    # Vérification des attributs de sécurité du cookie
    set_cookie = res.headers.get("set-cookie", "")
    assert f"{COOKIE_NAME}=" in set_cookie
    assert "httponly" in set_cookie.lower()
    assert "samesite=lax" in set_cookie.lower()
    assert "path=/" in set_cookie.lower()

    # Vérification de la persistance réelle et du hachage Bcrypt dans oboeru_test_db
    user_bdd = (
        db_session.query(Utilisateur)
        .filter(Utilisateur.email == "alice.dupont@oboeru.be")
        .first()
    )
    assert user_bdd is not None
    assert user_bdd.mot_de_passe != MDP_VALIDE
    assert user_bdd.mot_de_passe.startswith("$2b$12$")


def test_register_echoue_409_si_email_deja_existant_meme_avec_casse_et_espaces(client, db_session):
    res_1 = _inscrire_utilisateur(client, email="alice@oboeru.be", nom_complet="Alice 1")
    assert res_1.status_code == 201

    client.cookies.clear()
    res_2 = _inscrire_utilisateur(client, email="  ALICE@OBOERU.BE ", nom_complet="Alice 2")

    assert res_2.status_code == 409
    assert COOKIE_NAME not in res_2.headers.get("set-cookie", "")
    # Aucune ligne en doublon ni écrasement du compte d'origine
    users = db_session.query(Utilisateur).filter(Utilisateur.email == "alice@oboeru.be").all()
    assert len(users) == 1
    assert users[0].nom_complet == "Alice 1"


@pytest.mark.parametrize(
    "payload",
    [
        pytest.param({}, id="payload_vide"),
        pytest.param({"email": "pas-un-email", "mot_de_passe": MDP_VALIDE}, id="email_malforme"),
        pytest.param({"email": "bob@oboeru.be"}, id="mot_de_passe_manquant"),
    ],
)
def test_register_echoue_422_si_payload_invalide(client, db_session, payload):
    res = client.post("/api/auth/register", json=payload)

    assert res.status_code == 422
    assert db_session.query(Utilisateur).count() == 0


# =====================================================================
# 2. CONNEXION — POST /api/auth/login (US-102)
# =====================================================================

def test_login_succes_normalise_email_et_pose_cookie_httponly(client):
    _inscrire_utilisateur(client, email="bob@oboeru.be", nom_complet="Bob Martin")
    client.cookies.clear()

    res = client.post(
        "/api/auth/login",
        json={"email": "  BOB@OBOERU.BE  ", "mot_de_passe": MDP_VALIDE},
    )

    assert res.status_code == 200
    data = res.json()
    assert data["email"] == "bob@oboeru.be"
    assert "mot_de_passe" not in data

    set_cookie = res.headers.get("set-cookie", "")
    assert f"{COOKIE_NAME}=" in set_cookie
    assert "httponly" in set_cookie.lower()
    assert "samesite=lax" in set_cookie.lower()


def test_login_echoue_401_si_mot_de_passe_incorrect(client):
    _inscrire_utilisateur(client, email="bob@oboeru.be")
    client.cookies.clear()

    res = client.post(
        "/api/auth/login",
        json={"email": "bob@oboeru.be", "mot_de_passe": "MauvaisMdp999!"},
    )

    assert res.status_code == 401
    assert f"{COOKIE_NAME}=" not in res.headers.get("set-cookie", "")


def test_login_echoue_401_si_email_inconnu_avec_meme_message_generique(client):
    """Vérifie le rejet d'un compte inexistant sans révéler si l'e-mail existe (anti-énumération)."""
    _inscrire_utilisateur(client, email="bob@oboeru.be")
    client.cookies.clear()

    res_mauvais_mdp = client.post(
        "/api/auth/login",
        json={"email": "bob@oboeru.be", "mot_de_passe": "FauxMdp!"},
    )
    res_inconnu = client.post(
        "/api/auth/login",
        json={"email": "inconnu@oboeru.be", "mot_de_passe": MDP_VALIDE},
    )

    assert res_inconnu.status_code == 401
    assert f"{COOKIE_NAME}=" not in res_inconnu.headers.get("set-cookie", "")
    assert res_inconnu.json()["detail"] == res_mauvais_mdp.json()["detail"]


def test_login_echoue_422_si_champs_manquants(client):
    res = client.post("/api/auth/login", json={"email": "bob@oboeru.be"})
    assert res.status_code == 422


# =====================================================================
# 3. PROFIL COURANT — GET /api/auth/me (US-104)
# =====================================================================

def test_get_me_succes_avec_session_valide(client):
    reg = _inscrire_utilisateur(client, email="claire@oboeru.be", nom_complet="Claire")
    user_id = reg.json()["user_id"]

    res = client.get("/api/auth/me")

    assert res.status_code == 200
    data = res.json()
    assert data["user_id"] == user_id
    assert data["email"] == "claire@oboeru.be"
    assert data["nom_complet"] == "Claire"
    assert "mot_de_passe" not in data


def test_get_me_echoue_401_sans_cookie(client):
    res = client.get("/api/auth/me")
    assert res.status_code == 401


def test_get_me_echoue_401_avec_cookie_falsifie(client):
    client.cookies.set(COOKIE_NAME, "jeton.completement.invalide")
    res = client.get("/api/auth/me")
    assert res.status_code == 401


def test_get_me_echoue_401_avec_jeton_expire(client):
    reg = _inscrire_utilisateur(client, email="expire@oboeru.be")
    user_id = reg.json()["user_id"]

    jeton_expire = jwt.encode(
        {
            "sub": user_id,
            "role": "apprenant",
            "exp": datetime.now(timezone.utc) - timedelta(minutes=10),
        },
        JWT_SECRET_KEY,
        algorithm=JWT_ALGORITHM,
    )
    client.cookies.set(COOKIE_NAME, jeton_expire)

    res = client.get("/api/auth/me")
    assert res.status_code == 401


def test_get_me_echoue_401_si_utilisateur_supprime_de_la_bdd(client, db_session):
    """Un JWT encore valide pour un utilisateur supprimé de PostgreSQL doit être rejeté."""
    _inscrire_utilisateur(client, email="fantome@oboeru.be")
    user = db_session.query(Utilisateur).filter(Utilisateur.email == "fantome@oboeru.be").first()
    db_session.delete(user)
    db_session.commit()

    res = client.get("/api/auth/me")
    assert res.status_code == 401


# =====================================================================
# 4. DÉCONNEXION — POST /api/auth/logout (US-104)
# =====================================================================

def test_logout_supprime_cookie_et_bloque_acces_suivant_a_me(client):
    _inscrire_utilisateur(client, email="deconnexion@oboeru.be")
    assert client.get("/api/auth/me").status_code == 200

    res_logout = client.post("/api/auth/logout")
    assert res_logout.status_code == 200
    assert res_logout.json() == {"message": "Déconnexion réussie."}

    # L'accès protégé doit maintenant être refusé
    assert client.get("/api/auth/me").status_code == 401


def test_logout_sans_session_reste_idempotent_200(client):
    res = client.post("/api/auth/logout")
    assert res.status_code == 200


# =====================================================================
# 5. MISE À JOUR DU PROFIL — PATCH /api/auth/me (US-106)
# =====================================================================

def test_update_me_echoue_401_sans_session(client):
    res = client.patch("/api/auth/me", json={"nom_complet": "Pirate"})
    assert res.status_code == 401


def test_update_me_modifie_nom_complet_et_nettoie_espaces_sans_toucher_email(client, db_session):
    _inscrire_utilisateur(client, email="david@oboeru.be", nom_complet="David")

    res = client.patch("/api/auth/me", json={"nom_complet": "  David Vroman  "})

    assert res.status_code == 200
    data = res.json()
    assert data["nom_complet"] == "David Vroman"
    assert data["email"] == "david@oboeru.be"

    db_session.expire_all()
    user_bdd = db_session.query(Utilisateur).filter(Utilisateur.email == "david@oboeru.be").first()
    assert user_bdd.nom_complet == "David Vroman"


def test_update_me_nom_complet_espaces_seuls_remet_a_none(client, db_session):
    _inscrire_utilisateur(client, email="vide@oboeru.be", nom_complet="Ancien Nom")

    res = client.patch("/api/auth/me", json={"nom_complet": "     "})

    assert res.status_code == 200
    assert res.json()["nom_complet"] is None

    db_session.expire_all()
    user_bdd = db_session.query(Utilisateur).filter(Utilisateur.email == "vide@oboeru.be").first()
    assert user_bdd.nom_complet is None


def test_update_me_modifie_email_normalise_et_invalide_ancien_email_au_login(client):
    _inscrire_utilisateur(client, email="ancien@oboeru.be", nom_complet="Emma")

    res = client.patch("/api/auth/me", json={"email": "  NOUVEAU@Oboeru.BE  "})

    assert res.status_code == 200
    assert res.json()["email"] == "nouveau@oboeru.be"
    assert res.json()["nom_complet"] == "Emma"

    # L'ancien e-mail ne permet plus de se connecter, le nouveau oui
    client.cookies.clear()
    assert client.post("/api/auth/login", json={"email": "ancien@oboeru.be", "mot_de_passe": MDP_VALIDE}).status_code == 401
    assert client.post("/api/auth/login", json={"email": "nouveau@oboeru.be", "mot_de_passe": MDP_VALIDE}).status_code == 200


def test_update_me_meme_email_casse_differente_ne_declenche_pas_409(client):
    _inscrire_utilisateur(client, email="meme@oboeru.be", nom_complet="Lucas")

    res = client.patch("/api/auth/me", json={"email": "  MEME@OBOERU.BE  "})

    assert res.status_code == 200
    assert res.json()["email"] == "meme@oboeru.be"


def test_update_me_echoue_409_si_email_deja_utilise_par_un_autre_compte(client, db_session):
    _inscrire_utilisateur(client, email="alice@oboeru.be", nom_complet="Alice")
    # En inscrivant Bob ensuite, le cookie de `client` devient celui de Bob
    _inscrire_utilisateur(client, email="bob@oboeru.be", nom_complet="Bob")

    res = client.patch("/api/auth/me", json={"email": "  ALICE@OBOERU.BE "})

    assert res.status_code == 409
    db_session.expire_all()
    bob_bdd = db_session.query(Utilisateur).filter(Utilisateur.email == "bob@oboeru.be").first()
    assert bob_bdd is not None


def test_update_me_payload_vide_ne_modifie_rien(client):
    _inscrire_utilisateur(client, email="stable@oboeru.be", nom_complet="Stable")

    res = client.patch("/api/auth/me", json={})

    assert res.status_code == 200
    assert res.json()["email"] == "stable@oboeru.be"
    assert res.json()["nom_complet"] == "Stable"


# =====================================================================
# 6. PRÉFÉRENCES GLOBALES — PATCH /api/auth/me/preferences (US-107)
# =====================================================================

def test_update_preferences_echoue_401_sans_session(client):
    res = client.patch("/api/auth/me/preferences", json={"voix": "nova"})
    assert res.status_code == 401


def test_update_preferences_fusionne_partiellement_sans_ecraser_existant(client, db_session):
    """Vérifie que 2 PATCH partiels successifs se fusionnent et qu'une mise à jour n'écrase que sa clé."""
    _inscrire_utilisateur(client, email="prefs@oboeru.be")

    # 1er PATCH partiel (ajuste les clés si UpdatePreferencesRequest utilise d'autres noms dans schemas/auth.py)
    res_1 = client.patch("/api/auth/me/preferences", json={"voix": "nova", "volume": 80})
    assert res_1.status_code == 200
    assert res_1.json()["preferences_globales"]["voix"] == "nova"
    assert res_1.json()["preferences_globales"]["volume"] == 80

    # 2e PATCH partiel sur un autre champ : les valeurs précédentes doivent rester intactes
    res_2 = client.patch("/api/auth/me/preferences", json={"vitesse": 1.25})
    assert res_2.status_code == 200
    prefs = res_2.json()["preferences_globales"]
    assert prefs["voix"] == "nova"
    assert prefs["volume"] == 80
    assert prefs["vitesse"] == 1.25

    # 3e PATCH modifiant une clé existante sans perdre les autres
    res_3 = client.patch("/api/auth/me/preferences", json={"volume": 50})
    assert res_3.status_code == 200
    prefs_final = res_3.json()["preferences_globales"]
    assert prefs_final["voix"] == "nova"
    assert prefs_final["volume"] == 50
    assert prefs_final["vitesse"] == 1.25

    # L'API complète bien les préférences non modifiées avec leurs valeurs par défaut
    assert prefs_final["silence"] == 3.0
    assert prefs_final["utiliser_traduction"] is True
    assert prefs_final["langue_traduction"] == ""

    # PostgreSQL ne stocke que les clés explicitement personnalisées
    db_session.expire_all()
    user_bdd = db_session.query(Utilisateur).filter(Utilisateur.email == "prefs@oboeru.be").first()
    assert user_bdd.preferences_globales == {
        "voix": "nova",
        "volume": 50,
        "vitesse": 1.25,
    }


def test_update_preferences_payload_vide_conserve_existant(client):
    _inscrire_utilisateur(client, email="prefs_vide@oboeru.be")
    client.patch("/api/auth/me/preferences", json={"voix": "onyx"})

    res = client.patch("/api/auth/me/preferences", json={})

    assert res.status_code == 200
    assert res.json()["preferences_globales"]["voix"] == "onyx"
    
# =====================================================================
# 7. VALIDATION & BORNES DES SCHÉMAS (Register / Login / UpdateProfile)
# =====================================================================

@pytest.mark.parametrize(
    "payload",
    [
        pytest.param(
            {"email": "min8@oboeru.be", "mot_de_passe": "A" * 8},
            id="register_mdp_borne_min_8_et_nom_omis",
        ),
        pytest.param(
            {"email": "max72@oboeru.be", "mot_de_passe": "B" * 72, "nom_complet": "N" * 120},
            id="register_mdp_borne_max_72_et_nom_borne_max_120",
        ),
    ],
)
def test_register_accepte_bornes_exactes(client, payload):
    res = client.post("/api/auth/register", json=payload)

    assert res.status_code == 201
    if "nom_complet" not in payload:
        assert res.json()["nom_complet"] is None
    else:
        assert len(res.json()["nom_complet"]) == 120


@pytest.mark.parametrize(
    "payload",
    [
        pytest.param(
            {"email": "court@oboeru.be", "mot_de_passe": "A" * 7},
            id="register_mdp_trop_court_7",
        ),
        pytest.param(
            {"email": "long@oboeru.be", "mot_de_passe": "B" * 73},
            id="register_mdp_trop_long_73",
        ),
        pytest.param(
            {"email": "nomlong@oboeru.be", "mot_de_passe": MDP_VALIDE, "nom_complet": "N" * 121},
            id="register_nom_complet_trop_long_121",
        ),
    ],
)
def test_register_echoue_422_si_bornes_depassees(client, db_session, payload):
    res = client.post("/api/auth/register", json=payload)

    assert res.status_code == 422
    assert db_session.query(Utilisateur).count() == 0


@pytest.mark.parametrize(
    "payload",
    [
        pytest.param({"email": "pas-un-email", "mot_de_passe": MDP_VALIDE}, id="login_email_invalide"),
        pytest.param({"email": "bob@oboeru.be", "mot_de_passe": ""}, id="login_mdp_vide"),
    ],
)
def test_login_echoue_422_si_format_invalide(client, payload):
    res = client.post("/api/auth/login", json=payload)
    assert res.status_code == 422


def test_update_me_accepte_nom_complet_borne_120(client):
    _inscrire_utilisateur(client, email="borne120@oboeru.be")
    nom_120 = "X" * 120

    res = client.patch("/api/auth/me", json={"nom_complet": nom_120})

    assert res.status_code == 200
    assert res.json()["nom_complet"] == nom_120


@pytest.mark.parametrize(
    "payload",
    [
        pytest.param({"email": "invalide-sans-arobase"}, id="update_email_invalide"),
        pytest.param({"nom_complet": "X" * 121}, id="update_nom_complet_trop_long_121"),
    ],
)
def test_update_me_echoue_422_si_format_ou_borne_invalide(client, payload):
    _inscrire_utilisateur(client, email="valide@oboeru.be", nom_complet="Valide")

    res = client.patch("/api/auth/me", json=payload)
    assert res.status_code == 422


# =====================================================================
# 8. VALIDATION COMPLÈTE DES PRÉFÉRENCES (Valides vs Contraires 422)
# =====================================================================

def test_update_preferences_accepte_toutes_valeurs_autorisees_et_bornes(client):
    """Vérifie chaque domaine valide et ses bornes (voix, volume, vitesse, silence, traduction, langue)."""
    _inscrire_utilisateur(client, email="prefs_all@oboeru.be")

    # Toutes les voix autorisées
    for voix in ("nova", "alloy", "onyx"):
        res = client.patch("/api/auth/me/preferences", json={"voix": voix})
        assert res.status_code == 200
        assert res.json()["preferences_globales"]["voix"] == voix

    # Bornes volume (0, 55, 100)
    for volume in (0, 55, 100):
        res = client.patch("/api/auth/me/preferences", json={"volume": volume})
        assert res.status_code == 200
        assert res.json()["preferences_globales"]["volume"] == volume

    # Toutes les vitesses autorisées
    for vitesse in (0.25, 0.5, 0.75, 1.0, 1.25, 1.5, 2.0):
        res = client.patch("/api/auth/me/preferences", json={"vitesse": vitesse})
        assert res.status_code == 200
        assert res.json()["preferences_globales"]["vitesse"] == vitesse

    # Bornes silence (0.0, 2.5, 10.0)
    for silence in (0.0, 2.5, 10.0):
        res = client.patch("/api/auth/me/preferences", json={"silence": silence})
        assert res.status_code == 200
        assert res.json()["preferences_globales"]["silence"] == silence

    # Bascule explicite False puis True (vérifie que False n'est pas ignoré)
    res_false = client.patch("/api/auth/me/preferences", json={"utiliser_traduction": False})
    assert res_false.status_code == 200
    assert res_false.json()["preferences_globales"]["utiliser_traduction"] is False

    res_true = client.patch("/api/auth/me/preferences", json={"utiliser_traduction": True})
    assert res_true.status_code == 200
    assert res_true.json()["preferences_globales"]["utiliser_traduction"] is True

    # Toutes les langues de traduction autorisées (dont réinitialisation à "")
    for langue in ("fr", "en", ""):
        res = client.patch("/api/auth/me/preferences", json={"langue_traduction": langue})
        assert res.status_code == 200
        assert res.json()["preferences_globales"]["langue_traduction"] == langue


@pytest.mark.parametrize(
    "payload",
    [
        pytest.param({"voix": "echo"}, id="voix_inconnue"),
        pytest.param({"voix": ""}, id="voix_vide"),
        pytest.param({"volume": -5}, id="volume_negatif"),
        pytest.param({"volume": 105}, id="volume_superieur_100"),
        pytest.param({"volume": 52}, id="volume_non_multiple_de_5"),
        pytest.param({"volume": 50.5}, id="volume_flottant"),
        pytest.param({"vitesse": 0.0}, id="vitesse_nulle"),
        pytest.param({"vitesse": 1.1}, id="vitesse_hors_grille_1_1"),
        pytest.param({"vitesse": 1.75}, id="vitesse_hors_grille_1_75"),
        pytest.param({"vitesse": 3.0}, id="vitesse_trop_elevee"),
        pytest.param({"vitesse": -1.0}, id="vitesse_negative"),
        pytest.param({"silence": -0.5}, id="silence_negatif"),
        pytest.param({"silence": 10.5}, id="silence_superieur_10"),
        pytest.param({"silence": 1.3}, id="silence_non_multiple_de_0_5"),
        pytest.param({"utiliser_traduction": "peut-etre"}, id="utiliser_traduction_non_booleen"),
        pytest.param({"langue_traduction": "jp"}, id="langue_non_autorisee"),
        pytest.param({"langue_traduction": "FR"}, id="langue_sensible_a_la_casse"),
    ],
)
def test_update_preferences_echoue_422_si_valeur_invalide(client, db_session, payload):
    _inscrire_utilisateur(client, email="prefs_invalide@oboeru.be")

    res = client.patch("/api/auth/me/preferences", json=payload)

    assert res.status_code == 422
    # Aucune donnée invalide ne doit être persistée en BDD
    db_session.expire_all()
    user_bdd = db_session.query(Utilisateur).filter(Utilisateur.email == "prefs_invalide@oboeru.be").first()
    assert not user_bdd.preferences_globales


# =====================================================================
# 9. NORMALISATION DÉFENSIVE EN LECTURE (UserResponse.normaliser_preferences)
# =====================================================================

@pytest.mark.parametrize(
    "prefs_brutes, cle, attendu",
    [
        pytest.param({"volume": -20}, "volume", 0, id="volume_negatif_clamp_0"),
        pytest.param({"volume": 150}, "volume", 100, id="volume_trop_haut_clamp_100"),
        pytest.param({"volume": 73}, "volume", 75, id="volume_arrondi_multiple_de_5_haut"),
        pytest.param({"volume": 72}, "volume", 70, id="volume_arrondi_multiple_de_5_bas"),
        pytest.param({"vitesse": 1.8}, "vitesse", 1.0, id="vitesse_obsolete_fallback_1_0"),
    ],
)
def test_get_me_normalise_preferences_legacy_en_bdd_sans_erreur_500(
    client, db_session, prefs_brutes, cle, attendu
):
    """Vérifie qu'un JSONB historique hors normes en BDD est assaini à la volée par GET /api/auth/me."""
    _inscrire_utilisateur(client, email="legacy@oboeru.be")

    user_bdd = db_session.query(Utilisateur).filter(Utilisateur.email == "legacy@oboeru.be").first()
    user_bdd.preferences_globales = prefs_brutes
    db_session.commit()

    res = client.get("/api/auth/me")

    assert res.status_code == 200
    assert res.json()["preferences_globales"][cle] == attendu


def test_user_response_normalise_preferences_none_vers_valeurs_par_defaut():
    """Vérifie que preferences_globales=None retombe proprement sur les valeurs par défaut."""
    user = UserResponse.model_validate(
        {
            "user_id": uuid.uuid4(),
            "email": "nullprefs@oboeru.be",
            "nom_complet": None,
            "role": "apprenant",
            "plan_abonnement": "gratuit",
            "preferences_globales": None,
            "date_creation": datetime.now(timezone.utc),
        }
    )

    assert user.preferences_globales.voix == "nova"
    assert user.preferences_globales.volume == 100
    assert user.preferences_globales.vitesse == 1.0
    assert user.preferences_globales.silence == 3.0
    assert user.preferences_globales.utiliser_traduction is True
    assert user.preferences_globales.langue_traduction == ""