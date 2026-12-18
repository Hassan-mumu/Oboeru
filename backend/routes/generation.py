import asyncio
import json
import uuid
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, BackgroundTasks
from fastapi.responses import FileResponse, StreamingResponse
from pydantic import BaseModel

from services.audio_mixer import creer_piste_complet
from services.tts_services import generer_audio_mot

router = APIRouter(tags=["Génération Audio"])


# --- Schémas Pydantic ---
class ParametresAudio(BaseModel):
    voix: str
    volume: int
    vitesse: int
    silence: float


class ParametresSortie(BaseModel):
    utiliser_traduction: bool
    langue_traduction: Optional[str] = ""
    format: str


class GenerationPayload(BaseModel):
    lignes: List[Dict[str, Any]]
    parametres_audio: ParametresAudio
    parametres_sortie: ParametresSortie


# État en mémoire des générations en cours
taches_actives: Dict[str, Dict[str, Any]] = {}


def tache_generation_arriere_plan(task_id: str, payload: GenerationPayload):
    """Fonction exécutée en arrière-plan par FastAPI."""
    def mettre_a_jour_statut(pourcentage: int, message: str):
        taches_actives[task_id]["pourcentage"] = pourcentage
        taches_actives[task_id]["message"] = message

    vitesse_ratio = payload.parametres_audio.vitesse / 100.0
    nom_fichier_final = f"Lecon_{task_id}.mp3"

    resultat = creer_piste_complet(
        lignes=payload.lignes,
        voix=payload.parametres_audio.voix,
        volume=payload.parametres_audio.volume,
        vitesse=vitesse_ratio,
        silence_sec=payload.parametres_audio.silence,
        utiliser_trad=payload.parametres_sortie.utiliser_traduction,
        fichier_sortie=nom_fichier_final,
        callback_progression=mettre_a_jour_statut,
    )

    taches_actives[task_id]["termine"] = True
    if resultat["succes"]:
        taches_actives[task_id]["chemin_fichier"] = resultat["chemin"]
    else:
        taches_actives[task_id]["erreur"] = resultat["erreur"]


@router.get("/test-tts/")
async def tester_voix(
    voix: str = "nova",
    texte: str = "Ceci est un test de la voix sélectionnée pour votre leçon.",
):
    """Route dynamique pour l'aperçu vocal (US-206)."""
    resultat = generer_audio_mot(
        texte=texte,
        voix=voix,
        nom_fichier=f"apercu_{voix}.mp3",
    )

    if resultat["succes"]:
        return FileResponse(resultat["chemin"], media_type="audio/mpeg")
    return {"erreur": "La génération a échoué", "details": resultat["erreur"]}


@router.post("/api/generer-lecon/")
async def api_generer_lecon(payload: GenerationPayload, background_tasks: BackgroundTasks):
    task_id = str(uuid.uuid4())  

    taches_actives[task_id] = {
        "pourcentage": 0,
        "message": "Démarrage de la génération...",
        "termine": False,
    }

    background_tasks.add_task(tache_generation_arriere_plan, task_id, payload)
    return {"task_id": task_id, "message": "Génération démarrée"}


@router.get("/api/progression/{task_id}")
async def flux_progression(task_id: str):
    async def generateur_evenements():
        while True:
            etat = taches_actives.get(task_id)

            if not etat:
                yield f"data: {json.dumps({'erreur': 'Tâche introuvable'})}\n\n"
                break

            yield f"data: {json.dumps(etat)}\n\n"

            if etat["termine"]:
                break

            await asyncio.sleep(0.5)

    return StreamingResponse(generateur_evenements(), media_type="text/event-stream")


@router.get("/api/telecharger/{task_id}")
async def telecharger_lecon(task_id: str):
    etat = taches_actives.get(task_id)
    if not etat or not etat.get("termine"):
        return {"erreur": "Fichier non prêt ou introuvable"}

    if "erreur" in etat:
        return {"erreur": etat["erreur"]}

    return FileResponse(
        etat["chemin_fichier"],
        media_type="audio/mpeg",
        filename="Ma_Lecon_Oboeru.mp3",
    )