import asyncio
import json
import uuid
from typing import Any, Dict, Optional

from fastapi import APIRouter, BackgroundTasks, Depends
from fastapi.responses import FileResponse, StreamingResponse
from models import Utilisateur

from schemas.generation import GenerationPayload
from services.audio_mixer import generer_export_statique, generer_lecon_dynamique
from services.tts_services import generer_audio_mot
from services.auth_services import get_current_user_optional

router = APIRouter(tags=["Génération Audio"])

# État en mémoire des générations en cours
taches_actives: Dict[str, Dict[str, Any]] = {}


def tache_generation_arriere_plan(task_id: str, payload: GenerationPayload, user_id: uuid.UUID | None):
    """Fonction exécutée en arrière-plan par FastAPI."""
    def mettre_a_jour_statut(pourcentage: int, message: str):
        taches_actives[task_id]["pourcentage"] = pourcentage
        taches_actives[task_id]["message"] = message
        
    if user_id:
        resultat = generer_lecon_dynamique(
            user_id=user_id,
            titre=payload.titre,
            lignes=payload.lignes,
            parametres_audio=payload.parametres_audio.model_dump(),
            parametres_sortie=payload.parametres_sortie.model_dump(),
            source_import=payload.source_import,
            colonne_source=payload.colonne_source,
            colonne_traduction=payload.colonne_traduction,
            callback_progression=mettre_a_jour_statut,
            )
        
        if resultat["succes"]:
            taches_actives[task_id]["mode"] = "dynamique"
            taches_actives[task_id]["lecon_id"] = resultat["lecon_id"]
        else:
            taches_actives[task_id]["erreur"] = resultat["erreur"]
    
    else:
        
        resultat = generer_export_statique(
            lignes=payload.lignes,
            voix=payload.parametres_audio.voix,
            volume=payload.parametres_audio.volume,
            vitesse=payload.parametres_audio.vitesse,
            silence_sec=payload.parametres_audio.silence,
            utiliser_trad=payload.parametres_sortie.utiliser_traduction,
            fichier_sortie=f"Lecon_{task_id}.mp3",
            callback_progression=mettre_a_jour_statut,
        )

        if resultat["succes"]:
            taches_actives[task_id]["mode"] = "statique"
            taches_actives[task_id]["chemin_fichier"] = resultat["chemin"]
        else:
            taches_actives[task_id]["erreur"] = resultat["erreur"]

    taches_actives[task_id]["termine"] = True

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
async def api_generer_lecon(payload: GenerationPayload,
                            background_tasks: BackgroundTasks,
                            current_user: Optional[Utilisateur] = Depends(get_current_user_optional) ):
    
    user_id = None
    if current_user:
        user_id = current_user.user_id
    
    task_id = str(uuid.uuid4())  

    taches_actives[task_id] = {
        "pourcentage": 0,
        "message": "Démarrage de la génération...",
        "termine": False,
    }

    background_tasks.add_task(tache_generation_arriere_plan, task_id, payload, user_id)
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
    
    chemin_fichier = etat.get("chemin_fichier")
    if not chemin_fichier:
        return {"erreur": "Aucun fichier statique disponible pour cette tâche."}

    return FileResponse(
        chemin_fichier,
        media_type="audio/mpeg",
        filename="Ma_Lecon_Oboeru.mp3",
    )