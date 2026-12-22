import io
from pathlib import Path
from unittest.mock import patch

import pytest
from mutagen.id3 import ID3
from pydub import AudioSegment
from pydub.generators import Sine

from services.audio_mixer import (
    assembler_paire_audio,
    extraire_paire_mots,
    generer_export_statique,
    nettoyer_texte,
)


@pytest.fixture(scope="module")
def fake_tone_mp3_bytes() -> bytes:
    """Génère un court MP3 audible (440 Hz, 200 ms) pour tester aussi les variations de volume en dB."""
    buf = io.BytesIO()
    Sine(440).to_audio_segment(duration=200).export(buf, format="mp3")
    return buf.getvalue()

# =====================================================================
# 1. FRANÇAIS — 20 situations distinctes
# =====================================================================
@pytest.mark.parametrize(
    "entree, attendu",
    [
        pytest.param("bonjour", "bonjour", id="fr_simple_sans_parenthese"),
        pytest.param("été (saison)", "été", id="fr_parenthese_en_fin"),
        pytest.param("(familier) bagnole", "bagnole", id="fr_parenthese_en_debut"),
        pytest.param("l'été (très chaud) à Bruxelles", "l'été à Bruxelles", id="fr_parenthese_au_milieu"),
        pytest.param("chat (m.) et chatte (f.)", "chat et chatte", id="fr_plusieurs_parentheses"),
        pytest.param("étudiant(e)", "étudiant", id="fr_parenthese_collee_sans_espace"),
        pytest.param("voiture () rouge", "voiture rouge", id="fr_parentheses_vides"),
        pytest.param("(à réviser pour l'examen)", "", id="fr_uniquement_une_parenthese"),
        pytest.param("   le   café   chaud   ", "le café chaud", id="fr_espaces_multiples_et_bords"),
        pytest.param("un livre\tintéressant\n(chapitre 2)", "un livre intéressant", id="fr_tabulation_et_saut_ligne"),
        pytest.param("apprendre (note ligne 1\nnote ligne 2) vite", "apprendre vite", id="fr_parenthese_multiligne"),
        pytest.param("10\u00a0euros\u00a0(environ)", "10 euros", id="fr_espace_insecable_excel"),
        pytest.param("garçon naïf où ça ? (exemple)", "garçon naïf où ça ?", id="fr_accents_cedille_trema"),
        pytest.param("cœur et œuf (masculin) / ex æquo", "cœur et œuf, ex æquo", id="fr_ligatures_oe_ae"),
        pytest.param("aujourd'hui, c'est l'heure (oral)", "aujourd'hui, c'est l'heure", id="fr_apostrophe_typographique"),
        pytest.param("« Bonjour ! » (salutation)", "« Bonjour ! »", id="fr_guillemets_francais"),
        pytest.param("arc-en-ciel (nom composé)", "arc-en-ciel", id="fr_trait_union_compose"),
        pytest.param("un / une élève (mixte)", "un, une élève", id="fr_slash_alternative"),
        pytest.param("se dépêcher [verbe pronominal]", "se dépêcher", id="fr_crochets_conserves"),
        pytest.param("phrase (oubli de fermeture", "phrase (oubli de fermeture", id="fr_parenthese_non_fermee"),
    ],
)
def test_nettoyer_texte_francais(entree, attendu):
    assert nettoyer_texte(entree) == attendu


# =====================================================================
# 2. ANGLAIS — 20 situations distinctes
# =====================================================================
@pytest.mark.parametrize(
    "entree, attendu",
    [
        pytest.param("give up (stop trying)", "give up", id="en_phrasal_verb_note_fin"),
        pytest.param("go (went, gone)", "go", id="en_verbe_irregulier_temps"),
        pytest.param("don't worry, I'm fine (informal)", "don't worry, I'm fine", id="en_contraction_apostrophe"),
        pytest.param("my brother's car (singular)", "my brother's car", id="en_possessif_s"),
        pytest.param("colour / color (UK/US)", "colour, color", id="en_variante_uk_us_slash"),
        pytest.param("schedule (/ˈʃedjuːl/)", "schedule", id="en_ipa_dans_parentheses_supprimee"),
        pytest.param("thought /θɔːt/", "thought /θɔːt/", id="en_ipa_entre_slashs_conservee"),
        pytest.param("ASAP (As Soon As Possible)", "ASAP", id="en_acronyme_developpe"),
        pytest.param("well-known (adjective)", "well-known", id="en_compose_tiret"),
        pytest.param("“Break a leg!” (idiom)", "“Break a leg!”", id="en_guillemets_anglais_courbes"),
        pytest.param("wait a second... (hesitation)", "wait a second...", id="en_points_de_suspension"),
        pytest.param("rule: read first; then speak (tip)", "rule: read first; then speak", id="en_deux_points_et_point_virgule"),
        pytest.param("$50 & 20% off (sale)", "$50 & 20% off", id="en_monnaie_et_pourcentage"),
        pytest.param("R&D + QA (business)", "R&D + QA", id="en_esperluette_et_plus"),
        pytest.param("to <someone> (preposition)", "to <someone>", id="en_chevrons_conserves"),
        pytest.param("hello {name} (template)", "hello {name}", id="en_accolades_conservees"),
        pytest.param("however (formal), it works", "however , it works", id="en_parenthese_avant_virgule"),
        pytest.param("run (v.) (irregular)", "run", id="en_deux_parentheses_consecutives"),
        pytest.param("first line\r\nsecond line (note)", "first line second line", id="en_retour_chariot_windows_crlf"),
        pytest.param("B2 Level - Unit 12 (2026)", "B2 Level - Unit 12", id="en_majuscules_et_chiffres"),
    ],
)
def test_nettoyer_texte_anglais(entree, attendu):
    assert nettoyer_texte(entree) == attendu


# =====================================================================
# 3. JAPONAIS — 20 situations distinctes
# =====================================================================
@pytest.mark.parametrize(
    "entree, attendu",
    [
        pytest.param("食べる(たべる)", "食べる", id="jp_kanji_furigana_ascii"),
        pytest.param("食べる（たべる）", "食べる", id="jp_kanji_furigana_pleine_chasse"),
        pytest.param("猫(ねこ）", "猫", id="jp_parentheses_mixtes"),
        pytest.param("食(た)べる", "食べる", id="jp_furigana_avant_okurigana"),
        pytest.param("日(に)本(ほん)語(ご)", "日本語", id="jp_plusieurs_furigana_dans_un_mot"),
        pytest.param("私(わたし)は学生(がくせい)です。", "私は学生です。", id="jp_phrase_complete_avec_furigana"),
        pytest.param("コーヒー（café）", "コーヒー", id="jp_katakana_allongement_voyelle"),
        pytest.param("アルバイト・パート（job étudiant）", "アルバイト・パート", id="jp_katakana_point_median"),
        pytest.param("おはようございます", "おはようございます", id="jp_hiragana_seul_intact"),
        pytest.param("こんにちは\u3000世界（せかい）", "こんにちは 世界", id="jp_espace_pleine_chasse_u3000"),
        pytest.param("本当ですか！？（vraiment ?）", "本当ですか！？", id="jp_ponctuation_japonaise"),
        pytest.param("「ありがとう」（merci）", "「ありがとう」", id="jp_guillemets_simples"),
        pytest.param("『千と千尋の神隠し』（film）", "『千と千尋の神隠し』", id="jp_guillemets_doubles_titre"),
        pytest.param("〜から〜まで（de ... à ...）", "〜から〜まで", id="jp_vague_japonaise_tilde"),
        pytest.param("人々（ひとびと）", "人々", id="jp_marque_repetition_kanji"),
        pytest.param("（丁寧語）いらっしゃいませ", "いらっしゃいませ", id="jp_tag_politesse_en_debut"),
        pytest.param("元気(genki)", "元気", id="jp_romaji_en_fin"),
        pytest.param("ｶﾀｶﾅ（demi-chasse）", "ｶﾀｶﾅ", id="jp_katakana_demi_chasse"),
        pytest.param("勉強（べんきょう\nJLPT N5）する", "勉強する", id="jp_note_multiligne_pleine_chasse"),
        pytest.param("（発音注意）", "", id="jp_uniquement_note_pleine_chasse"),
    ],
)
def test_nettoyer_texte_japonais(entree, attendu):
    assert nettoyer_texte(entree) == attendu


# =====================================================================
# 4. CAS TECHNIQUES — Types non-textuels & chaînes vides (Pandas/Excel)
# =====================================================================
@pytest.mark.parametrize(
    "entree",
    [
        pytest.param(None, id="type_none"),
        pytest.param(123, id="type_entier"),
        pytest.param(45.67, id="type_flottant"),
        pytest.param(float("nan"), id="type_nan_pandas"),
        pytest.param(True, id="type_booleen"),
        pytest.param(["猫"], id="type_liste"),
        pytest.param({"mot": "猫"}, id="type_dict"),
        pytest.param("", id="chaine_vide"),
        pytest.param(" \t \n \u3000 ", id="espaces_tabs_et_u3000_seuls"),
    ],
)
def test_nettoyer_texte_entrees_vides_ou_invalides(entree):
    assert nettoyer_texte(entree) == ""

def test_extraire_paire_mots_colonnes_explicites_et_fallback():
    """Vérifie l'extraction avec colonnes nommées et le fallback sur les 2 premières colonnes."""
    ligne_1 = {"Notes": "JLPT N5", "Japonais": " 猫(ねこ) ", "Français": " chat "}
    paires_1 = extraire_paire_mots(
        ligne_1, colonne_source="Japonais", colonne_traduction="Français"
    )
    assert paires_1 == ("猫", "chat")

    ligne_2 = {"Col1": "犬(いぬ)", "Col2": "chien"}
    paires_2 = extraire_paire_mots(ligne_2)
    assert paires_2 == ("犬", "chien")


def test_assembler_paire_audio_insere_bon_silence(tmp_path, monkeypatch, fake_mp3_bytes):
    """Vérifie que assembler_paire_audio concatène les 2 MP3 + le silence exact."""
    monkeypatch.chdir(tmp_path)

    src_path = tmp_path / "src.mp3"
    trad_path = tmp_path / "trad.mp3"
    src_path.write_bytes(fake_mp3_bytes)
    trad_path.write_bytes(fake_mp3_bytes)

    result = assembler_paire_audio(
        str(src_path), str(trad_path), 1.5, "paire_test.mp3"
    )

    assert result["succes"] is True
    assert Path(result["chemin"]).exists() is True

    audio_mp3 = AudioSegment.from_mp3(result["chemin"])
    assert 1850 <= len(audio_mp3) <= 2150


# --- Helper de mock OpenAI + Export statique complet ---

def _creer_mock_tts(mp3_bytes: bytes):
    """Retourne une fausse fonction qui remplace services.audio_mixer.generer_audio_mot sans appel OpenAI."""
    def _fake_generer_audio_mot(texte, voix, nom_fichier, vitesse=1.0, sous_dossier=None):
        dossier = Path("audio") / sous_dossier if sous_dossier else Path("audio")
        dossier.mkdir(parents=True, exist_ok=True)
        chemin = dossier / nom_fichier
        chemin.write_bytes(mp3_bytes)
        return {"succes": True, "chemin": str(chemin)}

    return _fake_generer_audio_mot


def test_generer_export_statique_mock_openai_id3_et_purge(tmp_path, monkeypatch, fake_tone_mp3_bytes):
    """Vérifie l'export complet sans appeler OpenAI : appels TTS, purge des temp, tags ID3 et SSE 100 %."""
    monkeypatch.chdir(tmp_path)
    progressions = []
    lignes = [
        {"Japonais": "猫(ねこ)", "Français": "chat"},
        {"Japonais": "犬(いぬ)", "Français": "chien"},
    ]

    with patch(
        "services.audio_mixer.generer_audio_mot",
        side_effect=_creer_mock_tts(fake_tone_mp3_bytes),
    ) as mock_tts:
        res = generer_export_statique(
            lignes=lignes,
            voix="nova",
            volume=100,
            vitesse=1.0,
            silence_sec=1.0,
            utiliser_trad=True,
            fichier_sortie="export_test.mp3",
            callback_progression=lambda pct, msg: progressions.append((pct, msg)),
        )

    assert res["succes"] is True
    chemin_final = Path(res["chemin"])
    assert chemin_final.exists() is True

    # 2 paires * 2 langues = 4 appels TTS, furigana retirés avant l'appel
    assert mock_tts.call_count == 4
    assert mock_tts.call_args_list[0].args[0] == "猫"

    # Purge des fichiers temporaires
    assert list(Path("audio").glob("temp_*.mp3")) == []

    # Balise titre ID3 présente
    tags = ID3(str(chemin_final))
    assert "TIT2" in tags

    # Progression bien terminée à 100 %
    assert progressions[-1][0] == 100


def test_generer_export_statique_volume_logarithmique_et_muet(tmp_path, monkeypatch, fake_tone_mp3_bytes):
    """Vérifie que volume=50 baisse le niveau d'environ -6 dB et que volume=0 coupe le son."""
    monkeypatch.chdir(tmp_path)
    lignes = [{"Japonais": "水", "Français": "eau"}]

    with patch(
        "services.audio_mixer.generer_audio_mot",
        side_effect=_creer_mock_tts(fake_tone_mp3_bytes),
    ):
        res_100 = generer_export_statique(lignes, "nova", 100, 1.0, 0.5, True, "vol_100.mp3")
        res_50 = generer_export_statique(lignes, "nova", 50, 1.0, 0.5, True, "vol_50.mp3")
        res_0 = generer_export_statique(lignes, "nova", 0, 1.0, 0.5, True, "vol_0.mp3")

    db_100 = AudioSegment.from_mp3(res_100["chemin"]).dBFS
    db_50 = AudioSegment.from_mp3(res_50["chemin"]).dBFS
    db_0 = AudioSegment.from_mp3(res_0["chemin"]).dBFS

    # 20 * log10(50 / 100) ≈ -6.02 dB
    diff_db = db_50 - db_100
    assert -7.5 <= diff_db <= -4.5

    # Volume = 0 applique -100 dB (quasi-silence complet)
    assert db_0 == float("-inf") or db_0 < -60