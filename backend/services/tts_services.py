from pathlib import Path
from typing import Optional
from openai import OpenAI, OpenAIError
from dotenv import load_dotenv

load_dotenv()

client = OpenAI()


def generer_audio_mot(
    texte: str,
    voix: str = "nova",
    nom_fichier: str = "test.mp3",
    vitesse: float = 1.0,
    sous_dossier: Optional[str] = None,
):
    """
    Envoie un texte à OpenAI et sauvegarde le fichier audio généré.
    Retourne le chemin relatif normalisé (ex: 'audio/lecons/<uuid>/mot_0_src.mp3').
    """
    try:
        dossier_audio = Path("audio") / sous_dossier if sous_dossier else Path("audio")
        dossier_audio.mkdir(parents=True, exist_ok=True)

        chemin_complet = dossier_audio / nom_fichier

        reponse = client.audio.speech.create(
            model="tts-1",
            voice=voix,
            input=texte,
            speed=vitesse,
        )

        reponse.write_to_file(chemin_complet)

        return {"succes": True, "chemin": chemin_complet.as_posix()}

    except (OpenAIError, OSError) as e:
        return {"succes": False, "erreur": str(e)}