import io
import json
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path
from unittest.mock import patch

import jwt
import pytest
from mutagen.id3 import ID3
from pydub import AudioSegment
from sqlalchemy.orm import sessionmaker

from models.contenu import Lecon, Mot
from routes.generation import taches_actives
from services.auth_services import COOKIE_NAME, JWT_ALGORITHM, JWT_SECRET_KEY

MDP_VALIDE = "Oboeru2026!"


# =====================================================================
# FIXTURES & HELPERS D'ISOLATION
# =====================================================================

@pytest.fixture(autouse=True)
def isoler_environnement_generation(tmp_path, monkeypatch, db_session):
    """
    Garantit une isolation stricte pour chaque test :
    - `taches_actives` vidé avant et après,
    - `Path("audio")` redirigé dans `tmp_path`,
    - `SessionLocal` dans `audio_mixer` redirigé vers `oboeru_test_db`.
    """
    taches_actives.clear()
    monkeypatch.chdir(tmp_path)

    test_session_factory = sessionmaker(
        autocommit=False,
        autoflush=False,
        bind=db_session.get_bind(),
        join_transaction_mode="create_savepoint",
    )
    monkeypatch.setattr("services.audio_mixer.SessionLocal", test_session_factory)

    yield

    taches_actives.clear()


def _creer_mock_tts(mp3_bytes: bytes):
    """Simule `generer_audio_mot` en écrivant un faux MP3 local sans appeler OpenAI."""
    def _fake_generer_audio_mot(texte, voix, nom_fichier, vitesse=1.0, sous_dossier=None):
        dossier = Path("audio") / sous_dossier if sous_dossier else Path("audio")
        dossier.mkdir(parents=True, exist_ok=True)
        chemin = dossier / nom_fichier
        chemin.write_bytes(mp3_bytes)
        return {"succes": True, "chemin": str(chemin)}

    return _fake_generer_audio_mot


def _inscrire_et_connecter(client, email: str = "apprenant@oboeru.be") -> uuid.UUID:
    res = client.post(
        "/api/auth/register",
        json={
            "email": email,
            "mot_de_passe": MDP_VALIDE,
            "nom_complet": "Apprenant Test",
        },
    )
    assert res.status_code == 201
    return uuid.UUID(res.json()["user_id"])


def _construire_payload(**overrides):
    """Construit un payload GenerationPayload valide avec surcharges ciblées."""
    base = {
        "titre": "Vocabulaire JLPT N5",
        "lignes": [
            {"Japonais": "猫(ねこ)", "Français": "chat"},
            {"Japonais": "犬(いぬ)", "Français": "chien"},
        ],
        "parametres_audio": {
            "voix": "nova",
            "volume": 100,
            "vitesse": 1.0,
            "silence": 0.5,
        },
        "parametres_sortie": {
            "format": "mp3",
            "utiliser_traduction": True,
        },
        "source_import": "excel",
        "colonne_source": None,
        "colonne_traduction": None,
    }
    base.update(overrides)
    return base


def _parser_evenements_sse(texte_reponse: str) -> list[dict]:
    return [
        json.loads(ligne.removeprefix("data: "))
        for ligne in texte_reponse.splitlines()
        if ligne.startswith("data: ")
    ]


# =====================================================================
# 1. APERÇU VOCAL — GET /test-tts/ 
# =====================================================================

def test_tester_voix_succes_parametres_par_defaut(client, fake_mp3_bytes):
    with patch(
        "routes.generation.generer_audio_mot",
        side_effect=_creer_mock_tts(fake_mp3_bytes),
    ) as mock_tts:
        res = client.get("/api/test-tts")

    assert res.status_code == 200
    assert res.headers["content-type"].startswith("audio/mpeg")
    assert "max-age=86400" in res.headers.get("cache-control", "")
    assert res.content == fake_mp3_bytes
    mock_tts.assert_called_once_with(
        texte="Bonjour, voici le premier mot de votre leçon.",
        voix="nova",
        nom_fichier="apercu_nova_source.mp3",
        sous_dossier="previews",
    )


def test_tester_voix_succes_partie_traduction_et_cache_disque(client, fake_mp3_bytes):
    with patch(
        "routes.generation.generer_audio_mot",
        side_effect=_creer_mock_tts(fake_mp3_bytes),
    ) as mock_tts:
        # 1er appel : génère le fichier dans audio/previews/
        res1 = client.get("/api/test-tts", params={"voix": "onyx", "partie": "traduction"})
        # 2e appel identique : servi depuis le cache sans rappeler le TTS
        res2 = client.get("/api/test-tts", params={"voix": "onyx", "partie": "traduction"})

    assert res1.status_code == 200
    assert res2.status_code == 200
    assert res1.headers["content-type"].startswith("audio/mpeg")
    assert res1.content == fake_mp3_bytes
    assert res2.content == fake_mp3_bytes
    mock_tts.assert_called_once_with(
        texte="Et voici sa traduction après votre temps de silence.",
        voix="onyx",
        nom_fichier="apercu_onyx_traduction.mp3",
        sous_dossier="previews",
    )


def test_tester_voix_parametres_invalides_renvoie_400(client):
    res_voix = client.get("/api/test-tts", params={"voix": "inconnue", "partie": "source"})
    assert res_voix.status_code == 400
    assert res_voix.json()["detail"] == "Voix non supportée."

    res_partie = client.get("/api/test-tts", params={"voix": "nova", "partie": "autre"})
    assert res_partie.status_code == 400
    assert res_partie.json()["detail"] == "Partie d'aperçu invalide."


def test_tester_voix_echec_tts_renvoie_500(client):
    with patch(
        "routes.generation.generer_audio_mot",
        return_value={"succes": False, "erreur": "Clé API OpenAI invalide"},
    ):
        res = client.get("/api/test-tts", params={"voix": "alloy"})

    assert res.status_code == 500
    assert res.json()["detail"] == "Clé API OpenAI invalide"


# =====================================================================
# 2. GÉNÉRATION VISITEUR / STATIQUE — POST /api/generer-lecon/ (US-303b)
# =====================================================================

def test_generer_lecon_visiteur_statique_avec_traduction_succes(client, db_session, fake_mp3_bytes):
    payload = _construire_payload(
        parametres_audio={"voix": "alloy", "volume": 100, "vitesse": 1.25, "silence": 0.5},
        parametres_sortie={"format": "mp3", "utiliser_traduction": True},
    )

    with patch(
        "services.audio_mixer.generer_audio_mot",
        side_effect=_creer_mock_tts(fake_mp3_bytes),
    ) as mock_tts:
        res = client.post("/api/generer-lecon/", json=payload)

    assert res.status_code == 200
    body = res.json()
    task_id = body["task_id"]
    uuid.UUID(task_id)  # Vérifie que task_id est bien un UUID valide
    assert body["message"] == "Génération démarrée"

    # La tâche de fond s'est exécutée : état final statique complet
    etat = taches_actives[task_id]
    assert etat["termine"] is True
    assert etat["pourcentage"] == 100
    assert etat["mode"] == "statique"
    assert "lecon_id" not in etat
    assert "erreur" not in etat

    chemin_final = Path(etat["chemin_fichier"])
    assert chemin_final.exists() is True
    assert chemin_final.name == f"Lecon_{task_id}.mp3"
    assert list(Path("audio").glob("temp_*.mp3")) == []
    assert "TIT2" in ID3(str(chemin_final))

    # 2 paires * 2 langues = 4 appels TTS, furigana retirés et vitesse transmise
    assert mock_tts.call_count == 4
    assert mock_tts.call_args_list[0].args[0] == "猫"
    assert mock_tts.call_args_list[0].args[1] == "alloy"
    assert mock_tts.call_args_list[0].args[3] == 1.25

    # Contraire du mode connecté : aucune persistance en BDD
    db_session.expire_all()
    assert db_session.query(Lecon).count() == 0
    assert db_session.query(Mot).count() == 0


def test_generer_lecon_visiteur_statique_sans_traduction(client, db_session, fake_mp3_bytes):
    """Contraire de utiliser_traduction=True : seules les sources sont synthétisées."""
    payload = _construire_payload(
        parametres_sortie={"format": "mp3", "utiliser_traduction": False},
    )

    with patch(
        "services.audio_mixer.generer_audio_mot",
        side_effect=_creer_mock_tts(fake_mp3_bytes),
    ) as mock_tts:
        res = client.post("/api/generer-lecon/", json=payload)

    assert res.status_code == 200
    task_id = res.json()["task_id"]
    etat = taches_actives[task_id]

    assert etat["termine"] is True
    assert etat["mode"] == "statique"
    assert Path(etat["chemin_fichier"]).exists() is True
    # 2 mots sources uniquement (jamais les traductions)
    assert mock_tts.call_count == 2
    assert [appel.args[0] for appel in mock_tts.call_args_list] == ["猫", "犬"]
    assert db_session.query(Lecon).count() == 0


@pytest.mark.parametrize("type_cookie", ["falsifie", "expire"])
def test_generer_lecon_cookie_invalide_ou_expire_bascule_en_statique(
    client, db_session, fake_mp3_bytes, type_cookie
):
    """`get_current_user_optional` ne bloque pas (pas de 401) mais bascule sur le mode visiteur."""
    if type_cookie == "falsifie":
        client.cookies.set(COOKIE_NAME, "jeton.invalide.signature")
    else:
        jeton_expire = jwt.encode(
            {
                "sub": str(uuid.uuid4()),
                "role": "apprenant",
                "exp": datetime.now(timezone.utc) - timedelta(minutes=10),
            },
            JWT_SECRET_KEY,
            algorithm=JWT_ALGORITHM,
        )
        client.cookies.set(COOKIE_NAME, jeton_expire)

    with patch(
        "services.audio_mixer.generer_audio_mot",
        side_effect=_creer_mock_tts(fake_mp3_bytes),
    ):
        res = client.post("/api/generer-lecon/", json=_construire_payload())

    assert res.status_code == 200
    etat = taches_actives[res.json()["task_id"]]
    assert etat["termine"] is True
    assert etat["mode"] == "statique"
    assert "lecon_id" not in etat
    assert db_session.query(Lecon).count() == 0


def test_generer_lecon_visiteur_statique_echec_exception_tts_enregistre_erreur(client, db_session):
    """Contraire du succès statique : une exception TTS renseigne `erreur` sans `chemin_fichier`."""
    with patch(
        "services.audio_mixer.generer_audio_mot",
        side_effect=RuntimeError("OpenAI indisponible"),
    ):
        res = client.post("/api/generer-lecon/", json=_construire_payload())

    assert res.status_code == 200
    etat = taches_actives[res.json()["task_id"]]

    assert etat["termine"] is True
    assert etat["erreur"] == "OpenAI indisponible"
    assert "mode" not in etat
    assert "chemin_fichier" not in etat
    assert db_session.query(Lecon).count() == 0


def test_generer_lecon_visiteur_statique_continue_si_un_mot_tts_echoue(client, fake_mp3_bytes):
    """En mode statique, un échec partiel (`succes=False`) sur une ligne n'interrompt pas l'export."""
    fake_ok = _creer_mock_tts(fake_mp3_bytes)
    appels = {"n": 0}

    def _tts_partiel(texte, voix, nom_fichier, vitesse=1.0, sous_dossier=None):
        appels["n"] += 1
        if appels["n"] == 1:
            return {"succes": False, "erreur": "Timeout ponctuel"}
        return fake_ok(texte, voix, nom_fichier, vitesse, sous_dossier)

    with patch("services.audio_mixer.generer_audio_mot", side_effect=_tts_partiel):
        res = client.post("/api/generer-lecon/", json=_construire_payload())

    assert res.status_code == 200
    etat = taches_actives[res.json()["task_id"]]
    assert etat["termine"] is True
    assert etat["mode"] == "statique"
    assert Path(etat["chemin_fichier"]).exists() is True


# =====================================================================
# 3. GÉNÉRATION CONNECTÉE / DYNAMIQUE — POST /api/generer-lecon/ (US-303b)
# =====================================================================

def test_generer_lecon_connecte_dynamique_avec_traduction_persiste_bdd_et_fichiers(
    client, db_session, fake_mp3_bytes
):
    user_id = _inscrire_et_connecter(client, email="dynamique@oboeru.be")
    payload = _construire_payload(
        titre="  Chapitre 1 : Animaux  ",
        parametres_audio={"voix": "onyx", "volume": 80, "vitesse": 1.5, "silence": 2.0},
        parametres_sortie={"format": "mp3", "utiliser_traduction": True},
        source_import="csv",
    )

    with patch(
        "services.audio_mixer.generer_audio_mot",
        side_effect=_creer_mock_tts(fake_mp3_bytes),
    ) as mock_tts:
        res = client.post("/api/generer-lecon/", json=payload)

    assert res.status_code == 200
    task_id = res.json()["task_id"]
    etat = taches_actives[task_id]

    assert etat["termine"] is True
    assert etat["pourcentage"] == 100
    assert etat["mode"] == "dynamique"
    assert "lecon_id" in etat
    assert "chemin_fichier" not in etat
    assert "erreur" not in etat

    # Vérification US-303b : les MP3 individuels sont générés à vitesse neutre (param `vitesse` non passé)
    assert mock_tts.call_count == 4
    for appel in mock_tts.call_args_list:
        assert "vitesse" not in appel.kwargs
        assert len(appel.args) < 4
        assert appel.kwargs["voix"] == "onyx"
        assert appel.kwargs["sous_dossier"] == f"lecons/{etat['lecon_id']}"

    # Vérification de la persistance dans PostgreSQL (oboeru_test_db)
    db_session.expire_all()
    lecon = db_session.query(Lecon).filter(Lecon.lecon_id == uuid.UUID(etat["lecon_id"])).first()
    assert lecon is not None
    assert lecon.user_id == user_id
    assert lecon.titre == "Chapitre 1 : Animaux"
    assert lecon.source_import == "csv"
    assert lecon.format_export == "mp3"
    assert lecon.chemin_fichier_statique is None
    assert lecon.parametres_audio["vitesse"] == 1.5
    assert lecon.parametres_audio["voix"] == "onyx"

    mots = (
        db_session.query(Mot)
        .filter(Mot.lecon_id == lecon.lecon_id)
        .order_by(Mot.position)
        .all()
    )
    assert len(mots) == 2
    assert [(m.position, m.mot_source, m.mot_traduction) for m in mots] == [
        (0, "猫", "chat"),
        (1, "犬", "chien"),
    ]
    for mot in mots:
        assert Path(mot.chemin_audio_source).exists() is True
        assert mot.chemin_audio_traduction is not None
        assert Path(mot.chemin_audio_traduction).exists() is True


def test_generer_lecon_connecte_dynamique_sans_traduction(client, db_session, fake_mp3_bytes):
    """Contraire de utiliser_traduction=True en mode dynamique : aucun MP3 de traduction créé."""
    _inscrire_et_connecter(client, email="dyn_sans_trad@oboeru.be")
    payload = _construire_payload(
        parametres_sortie={"format": "mp3", "utiliser_traduction": False},
    )

    with patch(
        "services.audio_mixer.generer_audio_mot",
        side_effect=_creer_mock_tts(fake_mp3_bytes),
    ) as mock_tts:
        res = client.post("/api/generer-lecon/", json=payload)

    assert res.status_code == 200
    etat = taches_actives[res.json()["task_id"]]
    assert etat["mode"] == "dynamique"
    assert mock_tts.call_count == 2

    db_session.expire_all()
    mots = (
        db_session.query(Mot)
        .filter(Mot.lecon_id == uuid.UUID(etat["lecon_id"]))
        .order_by(Mot.position)
        .all()
    )
    assert len(mots) == 2
    for mot in mots:
        assert Path(mot.chemin_audio_source).exists() is True
        assert mot.chemin_audio_traduction is None

    dossier_lecon = Path("audio") / "lecons" / etat["lecon_id"]
    assert list(dossier_lecon.glob("*_trad.mp3")) == []


def test_generer_lecon_connecte_dynamique_traduction_individuelle_vide(client, db_session, fake_mp3_bytes):
    """Avec utiliser_traduction=True, une ligne sans traduction ne plante pas et ne génère pas de MP3 trad."""
    _inscrire_et_connecter(client, email="dyn_trad_vide@oboeru.be")
    payload = _construire_payload(
        lignes=[
            {"Japonais": "水(みず)", "Français": "eau"},
            {"Japonais": "火(ひ)", "Français": ""},
        ],
    )

    with patch(
        "services.audio_mixer.generer_audio_mot",
        side_effect=_creer_mock_tts(fake_mp3_bytes),
    ) as mock_tts:
        res = client.post("/api/generer-lecon/", json=payload)

    assert res.status_code == 200
    etat = taches_actives[res.json()["task_id"]]
    assert etat["mode"] == "dynamique"
    # 3 appels : eau (src+trad) + feu (src uniquement)
    assert mock_tts.call_count == 3

    db_session.expire_all()
    mots = (
        db_session.query(Mot)
        .filter(Mot.lecon_id == uuid.UUID(etat["lecon_id"]))
        .order_by(Mot.position)
        .all()
    )
    assert mots[0].mot_traduction == "eau"
    assert mots[0].chemin_audio_traduction is not None
    assert mots[1].mot_source == "火"
    assert mots[1].mot_traduction is None
    assert mots[1].chemin_audio_traduction is None


@pytest.mark.parametrize(
    "colonne_source, colonne_traduction, attendu",
    [
        pytest.param("JP", "FR", ("桜", "cerisier"), id="colonnes_explicites"),
        pytest.param(None, None, ("N5", "桜"), id="fallback_deux_premieres_colonnes"),
    ],
)
def test_generer_lecon_connecte_dynamique_selection_colonnes(
    client, db_session, fake_mp3_bytes, colonne_source, colonne_traduction, attendu
):
    _inscrire_et_connecter(client, email=f"cols_{colonne_source}@oboeru.be")
    payload = _construire_payload(
        lignes=[{"Niveau": "N5", "JP": "桜(さくら)", "FR": "cerisier"}],
        colonne_source=colonne_source,
        colonne_traduction=colonne_traduction,
    )

    with patch(
        "services.audio_mixer.generer_audio_mot",
        side_effect=_creer_mock_tts(fake_mp3_bytes),
    ):
        res = client.post("/api/generer-lecon/", json=payload)

    assert res.status_code == 200
    etat = taches_actives[res.json()["task_id"]]
    db_session.expire_all()
    mot = db_session.query(Mot).filter(Mot.lecon_id == uuid.UUID(etat["lecon_id"])).first()
    assert (mot.mot_source, mot.mot_traduction) == attendu


def test_generer_lecon_connecte_dynamique_titre_espaces_fallback_par_defaut(
    client, db_session, fake_mp3_bytes
):
    _inscrire_et_connecter(client, email="titre_vide@oboeru.be")
    payload = _construire_payload(titre="     ")

    with patch(
        "services.audio_mixer.generer_audio_mot",
        side_effect=_creer_mock_tts(fake_mp3_bytes),
    ):
        res = client.post("/api/generer-lecon/", json=payload)

    assert res.status_code == 200
    etat = taches_actives[res.json()["task_id"]]
    db_session.expire_all()
    lecon = db_session.query(Lecon).filter(Lecon.lecon_id == uuid.UUID(etat["lecon_id"])).first()
    assert lecon.titre == "Leçon Oboeru"


def test_generer_lecon_connecte_dynamique_ignore_lignes_vides_et_conserve_positions_contiguës(
    client, db_session, fake_mp3_bytes
):
    _inscrire_et_connecter(client, email="lignes_vides@oboeru.be")
    payload = _construire_payload(
        lignes=[
            {"Japonais": "山(やま)", "Français": "montagne"},
            {"Japonais": "(note ignorée uniquement)", "Français": "ignoré"},
            {"Japonais": "   ", "Français": "vide"},
            {"Japonais": "川(かわ)", "Français": "rivière"},
        ],
    )

    with patch(
        "services.audio_mixer.generer_audio_mot",
        side_effect=_creer_mock_tts(fake_mp3_bytes),
    ):
        res = client.post("/api/generer-lecon/", json=payload)

    assert res.status_code == 200
    etat = taches_actives[res.json()["task_id"]]
    db_session.expire_all()
    mots = (
        db_session.query(Mot)
        .filter(Mot.lecon_id == uuid.UUID(etat["lecon_id"]))
        .order_by(Mot.position)
        .all()
    )
    assert [(m.position, m.mot_source, m.mot_traduction) for m in mots] == [
        (0, "山", "montagne"),
        (1, "川", "rivière"),
    ]


def test_generer_lecon_connecte_dynamique_aucun_mot_valide_rollback_et_nettoie_disque(
    client, db_session, fake_mp3_bytes
):
    """Contraire : si aucune ligne n'est exploitable, rollback complet BDD + 0 dossier orphelin."""
    _inscrire_et_connecter(client, email="aucun_mot@oboeru.be")
    payload = _construire_payload(
        lignes=[
            {"Japonais": "(commentaire seul)", "Français": "rien"},
            {"Japonais": "   ", "Français": ""},
        ],
    )

    with patch(
        "services.audio_mixer.generer_audio_mot",
        side_effect=_creer_mock_tts(fake_mp3_bytes),
    ) as mock_tts:
        res = client.post("/api/generer-lecon/", json=payload)

    assert res.status_code == 200
    etat = taches_actives[res.json()["task_id"]]

    assert etat["termine"] is True
    assert "Aucun mot valide" in etat["erreur"]
    assert "lecon_id" not in etat
    assert "mode" not in etat
    assert mock_tts.call_count == 0

    db_session.expire_all()
    assert db_session.query(Lecon).count() == 0
    assert db_session.query(Mot).count() == 0
    assert list(Path("audio").glob("lecons/*")) == []


def test_generer_lecon_connecte_dynamique_echec_tts_source_rollback_atomique(
    client, db_session, fake_mp3_bytes
):
    """Contraire (panne à mi-parcours sur la source) : rollback BDD + suppression des MP3 déjà créés."""
    _inscrire_et_connecter(client, email="rollback_src@oboeru.be")
    fake_ok = _creer_mock_tts(fake_mp3_bytes)
    appels = {"n": 0}

    def _tts_echoue_au_3e_appel(texte, voix, nom_fichier, vitesse=1.0, sous_dossier=None):
        appels["n"] += 1
        # Mot 0 (src + trad) réussit et écrit sur disque ; Mot 1 (src) échoue
        if appels["n"] == 3:
            return {"succes": False, "erreur": "Quota OpenAI dépassé"}
        return fake_ok(texte, voix, nom_fichier, vitesse, sous_dossier)

    with patch("services.audio_mixer.generer_audio_mot", side_effect=_tts_echoue_au_3e_appel):
        res = client.post("/api/generer-lecon/", json=_construire_payload())

    assert res.status_code == 200
    etat = taches_actives[res.json()["task_id"]]

    assert etat["termine"] is True
    assert etat["erreur"] == "Quota OpenAI dépassé"
    assert "lecon_id" not in etat
    assert "mode" not in etat

    # Atomicité : ni Lecon ni Mot en BDD, et le dossier audio/lecons/{id} a été purgé
    db_session.expire_all()
    assert db_session.query(Lecon).count() == 0
    assert db_session.query(Mot).count() == 0
    assert list(Path("audio").glob("lecons/*")) == []


def test_generer_lecon_connecte_dynamique_echec_tts_traduction_rollback_atomique(
    client, db_session, fake_mp3_bytes
):
    """Contraire (panne sur la traduction du 1er mot) : rollback BDD + suppression du MP3 source créé."""
    _inscrire_et_connecter(client, email="rollback_trad@oboeru.be")
    fake_ok = _creer_mock_tts(fake_mp3_bytes)
    appels = {"n": 0}

    def _tts_echoue_sur_trad(texte, voix, nom_fichier, vitesse=1.0, sous_dossier=None):
        appels["n"] += 1
        if appels["n"] == 2:
            return {"succes": False, "erreur": "Erreur synthèse traduction"}
        return fake_ok(texte, voix, nom_fichier, vitesse, sous_dossier)

    with patch("services.audio_mixer.generer_audio_mot", side_effect=_tts_echoue_sur_trad):
        res = client.post("/api/generer-lecon/", json=_construire_payload())

    assert res.status_code == 200
    etat = taches_actives[res.json()["task_id"]]

    assert etat["termine"] is True
    assert etat["erreur"] == "Erreur synthèse traduction"
    assert "lecon_id" not in etat

    db_session.expire_all()
    assert db_session.query(Lecon).count() == 0
    assert db_session.query(Mot).count() == 0
    assert list(Path("audio").glob("lecons/*")) == []


# =====================================================================
# 4. VALIDATION DU SCHÉMA & VALEURS PAR DÉFAUT — POST /api/generer-lecon/
# =====================================================================

def test_generer_lecon_payload_minimal_applique_valeurs_par_defaut(
    client, db_session, fake_mp3_bytes
):
    """Vérifie qu'un payload sans champs optionnels applique bien les défauts du schéma."""
    _inscrire_et_connecter(client, email="defauts@oboeru.be")
    payload_minimal = {
        "lignes": [{"Japonais": "鳥(とり)", "Français": "oiseau"}],
        "parametres_audio": {
            "voix": "nova",
            "volume": 100,
            "vitesse": 1.0,
            "silence": 1.0,
        },
        "parametres_sortie": {
            "utiliser_traduction": True,
            "format": "mp3",
        },
    }

    with patch(
        "services.audio_mixer.generer_audio_mot",
        side_effect=_creer_mock_tts(fake_mp3_bytes),
    ):
        res = client.post("/api/generer-lecon/", json=payload_minimal)

    assert res.status_code == 200
    etat = taches_actives[res.json()["task_id"]]
    assert etat["termine"] is True
    assert etat["mode"] == "dynamique"

    db_session.expire_all()
    lecon = db_session.query(Lecon).filter(Lecon.lecon_id == uuid.UUID(etat["lecon_id"])).first()
    assert lecon.titre == "Leçon Oboeru"
    assert lecon.source_import == "excel"
    assert lecon.format_export == "mp3"


def test_generer_lecon_accepte_langue_traduction_none(client, fake_mp3_bytes):
    """Vérifie le cas Optional[str] = None explicite sur `langue_traduction`."""
    payload = _construire_payload(
        parametres_sortie={
            "utiliser_traduction": True,
            "langue_traduction": None,
            "format": "mp3",
        }
    )

    with patch(
        "services.audio_mixer.generer_audio_mot",
        side_effect=_creer_mock_tts(fake_mp3_bytes),
    ):
        res = client.post("/api/generer-lecon/", json=payload)

    assert res.status_code == 200
    assert taches_actives[res.json()["task_id"]]["mode"] == "statique"


@pytest.mark.parametrize(
    "modifier_payload",
    [
        # --- Champs racine manquants ---
        pytest.param(lambda p: p.clear(), id="payload_vide"),
        pytest.param(lambda p: p.pop("lignes"), id="lignes_manquant"),
        pytest.param(lambda p: p.pop("parametres_audio"), id="parametres_audio_manquant"),
        pytest.param(lambda p: p.pop("parametres_sortie"), id="parametres_sortie_manquant"),
        # --- Champs requis manquants dans ParametresAudio ---
        pytest.param(lambda p: p["parametres_audio"].pop("voix"), id="audio_voix_manquante"),
        pytest.param(lambda p: p["parametres_audio"].pop("volume"), id="audio_volume_manquant"),
        pytest.param(lambda p: p["parametres_audio"].pop("vitesse"), id="audio_vitesse_manquante"),
        pytest.param(lambda p: p["parametres_audio"].pop("silence"), id="audio_silence_manquant"),
        # --- Champs requis manquants dans ParametresSortie ---
        pytest.param(
            lambda p: p["parametres_sortie"].pop("utiliser_traduction"),
            id="sortie_utiliser_traduction_manquant",
        ),
        pytest.param(lambda p: p["parametres_sortie"].pop("format"), id="sortie_format_manquant"),
        # --- Types invalides ---
        pytest.param(lambda p: p.__setitem__("titre", 12345), id="titre_mauvais_type"),
        pytest.param(lambda p: p.__setitem__("lignes", "pas-une-liste"), id="lignes_mauvais_type"),
        pytest.param(lambda p: p.__setitem__("lignes", ["pas-un-dict"]), id="lignes_element_non_dict"),
        pytest.param(lambda p: p["parametres_audio"].__setitem__("voix", ["nova"]), id="audio_voix_mauvais_type"),
        pytest.param(lambda p: p["parametres_audio"].__setitem__("volume", "fort"), id="audio_volume_str"),
        pytest.param(lambda p: p["parametres_audio"].__setitem__("volume", 50.5), id="audio_volume_flottant"),
        pytest.param(lambda p: p["parametres_audio"].__setitem__("vitesse", "rapide"), id="audio_vitesse_str"),
        pytest.param(lambda p: p["parametres_audio"].__setitem__("silence", "long"), id="audio_silence_str"),
        pytest.param(
            lambda p: p["parametres_sortie"].__setitem__("utiliser_traduction", "peut-etre"),
            id="sortie_utiliser_traduction_non_bool",
        ),
        pytest.param(lambda p: p["parametres_sortie"].__setitem__("format", 123), id="sortie_format_mauvais_type"),
    ],
)
def test_generer_lecon_echoue_422_si_payload_invalide(client, modifier_payload):
    payload = _construire_payload()
    modifier_payload(payload)

    res = client.post("/api/generer-lecon/", json=payload)

    assert res.status_code == 422
    assert taches_actives == {}

# =====================================================================
# 5. FLUX SSE DE PROGRESSION — GET /api/progression/{task_id}
# =====================================================================

def test_progression_sse_tache_inconnue_renvoie_erreur(client):
    res = client.get("/api/progression/tache-inexistante")

    assert res.status_code == 200
    assert res.headers["content-type"].startswith("text/event-stream")
    evenements = _parser_evenements_sse(res.text)
    assert evenements == [{"erreur": "Tâche introuvable"}]


def test_progression_sse_tache_statique_terminee(client, fake_mp3_bytes):
    with patch(
        "services.audio_mixer.generer_audio_mot",
        side_effect=_creer_mock_tts(fake_mp3_bytes),
    ):
        task_id = client.post("/api/generer-lecon/", json=_construire_payload()).json()["task_id"]

    res = client.get(f"/api/progression/{task_id}")

    assert res.status_code == 200
    assert res.headers["content-type"].startswith("text/event-stream")
    evenements = _parser_evenements_sse(res.text)
    assert len(evenements) == 1
    assert evenements[0]["termine"] is True
    assert evenements[0]["pourcentage"] == 100
    assert evenements[0]["mode"] == "statique"
    assert "chemin_fichier" in evenements[0]


def test_progression_sse_tache_dynamique_terminee(client, fake_mp3_bytes):
    _inscrire_et_connecter(client, email="sse_dyn@oboeru.be")
    with patch(
        "services.audio_mixer.generer_audio_mot",
        side_effect=_creer_mock_tts(fake_mp3_bytes),
    ):
        task_id = client.post("/api/generer-lecon/", json=_construire_payload()).json()["task_id"]

    res = client.get(f"/api/progression/{task_id}")

    assert res.status_code == 200
    assert res.headers["content-type"].startswith("text/event-stream")
    evenements = _parser_evenements_sse(res.text)
    assert len(evenements) == 1
    assert evenements[0]["termine"] is True
    assert evenements[0]["pourcentage"] == 100
    assert evenements[0]["mode"] == "dynamique"
    assert "lecon_id" in evenements[0]


def test_progression_sse_tache_en_erreur(client):
    task_id = "task-en-erreur"
    taches_actives[task_id] = {
        "pourcentage": 40,
        "message": "Échec",
        "termine": True,
        "erreur": "Quota dépassé",
    }

    res = client.get(f"/api/progression/{task_id}")

    assert res.status_code == 200
    evenements = _parser_evenements_sse(res.text)
    assert len(evenements) == 1
    assert evenements[0]["termine"] is True
    assert evenements[0]["erreur"] == "Quota dépassé"


def test_progression_sse_emet_plusieurs_evenements_jusqua_termine(client):
    """Vérifie la boucle SSE : émet l'état intermédiaire puis l'état final et ferme le flux."""
    task_id = "task-en-cours"
    taches_actives[task_id] = {
        "pourcentage": 40,
        "message": "Génération du mot 1/2...",
        "termine": False,
    }

    async def _fake_sleep(_delay):
        taches_actives[task_id]["pourcentage"] = 100
        taches_actives[task_id]["message"] = "Terminé !"
        taches_actives[task_id]["termine"] = True

    with patch("routes.generation.asyncio.sleep", side_effect=_fake_sleep):
        res = client.get(f"/api/progression/{task_id}")

    assert res.status_code == 200
    evenements = _parser_evenements_sse(res.text)
    assert len(evenements) == 2
    assert evenements[0]["pourcentage"] == 40
    assert evenements[0]["termine"] is False
    assert evenements[1]["pourcentage"] == 100
    assert evenements[1]["termine"] is True


# =====================================================================
# 6. TÉLÉCHARGEMENT — GET /api/telecharger/{task_id}
# =====================================================================

def test_telecharger_succes_pour_tache_statique_terminee(client, fake_mp3_bytes):
    with patch(
        "services.audio_mixer.generer_audio_mot",
        side_effect=_creer_mock_tts(fake_mp3_bytes),
    ):
        task_id = client.post("/api/generer-lecon/", json=_construire_payload()).json()["task_id"]

    res = client.get(f"/api/telecharger/{task_id}")

    assert res.status_code == 200
    assert res.headers["content-type"].startswith("audio/mpeg")
    assert "Ma_Lecon_Oboeru.mp3" in res.headers.get("content-disposition", "")
    assert len(res.content) > 0
    # Le flux téléchargé est un vrai MP3 décodable
    piste = AudioSegment.from_mp3(io.BytesIO(res.content))
    assert len(piste) > 0


def test_telecharger_echec_si_tache_inconnue(client):
    res = client.get("/api/telecharger/inconnue")

    assert res.status_code == 200
    assert res.json() == {"erreur": "Fichier non prêt ou introuvable"}


def test_telecharger_echec_si_tache_non_terminee(client):
    taches_actives["en-cours"] = {
        "pourcentage": 50,
        "message": "En cours...",
        "termine": False,
    }

    res = client.get("/api/telecharger/en-cours")

    assert res.status_code == 200
    assert res.json() == {"erreur": "Fichier non prêt ou introuvable"}


def test_telecharger_echec_si_tache_en_erreur(client):
    taches_actives["en-erreur"] = {
        "pourcentage": 100,
        "message": "Erreur",
        "termine": True,
        "erreur": "Erreur de mixage",
    }

    res = client.get("/api/telecharger/en-erreur")

    assert res.status_code == 200
    assert res.json() == {"erreur": "Erreur de mixage"}


def test_telecharger_echec_propre_pour_tache_dynamique_sans_fichier_statique(
    client, fake_mp3_bytes
):
    """Une tâche dynamique n'a pas de fichier statique : ne doit pas planter en KeyError (500)."""
    _inscrire_et_connecter(client, email="dl_dyn@oboeru.be")
    with patch(
        "services.audio_mixer.generer_audio_mot",
        side_effect=_creer_mock_tts(fake_mp3_bytes),
    ):
        task_id = client.post("/api/generer-lecon/", json=_construire_payload()).json()["task_id"]

    res = client.get(f"/api/telecharger/{task_id}")

    assert res.status_code == 200
    assert "erreur" in res.json()