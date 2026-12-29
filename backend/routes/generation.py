import asyncio
import json
import uuid
from typing import Any, Dict, Optional
from pathlib import Path

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException
from fastapi.responses import FileResponse, StreamingResponse
from models import Utilisateur

from schemas.generation import GenerationPayload
from services.audio_mixer import generer_export_statique, generer_lecon_dynamique
from services.tts_services import generer_audio_mot
from services.auth_services import get_current_user_optional

router = APIRouter(prefix="/api", tags=["Génération Audio"])

VOIX_AUTORISEES = {"nova", "alloy", "onyx"}

TEXTES_APERCU = {
    "source": "Bonjour, voici le premier mot de votre leçon.",
    "traduction": "Et voici sa traduction après votre temps de silence.",
}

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

@router.get("/test-tts")
async def tester_voix(voix: str = "nova", partie: str = "source" ):
    """Route d'aperçu vocal statique avec cache disque (US-302b)."""
    # TODO 1 : Valider `voix` et `partie`
    # - Si `voix` n'est pas dans VOIX_AUTORISEES -> lever HTTPException(status_code=400, detail="Voix non supportée.")
    # - Si `partie` n'est pas dans TEXTES_APERCU -> lever HTTPException(status_code=400, detail="Partie d'aperçu invalide.")
    
    if voix not in VOIX_AUTORISEES :
        raise HTTPException(status_code=400, detail="Voix non supportée.")
    if partie not in TEXTES_APERCU:
        raise HTTPException(status_code=400, detail="Partie d'aperçu invalide.")

    # TODO 2 : Construire le nom de fichier et son chemin dans le cache
    # - nom_fichier = f"apercu_{voix}_{partie}.mp3"
    # - chemin_cache = Path("audio") / "previews" / nom_fichier
    
    nom_fichier = f"apercu_{voix}_{partie}.mp3"
    chemin_cache = Path("audio") / "previews" / nom_fichier

    # TODO 3 : Si le fichier n'existe pas encore sur le disque (`not chemin_cache.exists()`),
    # appeler `generer_audio_mot(...)` avec :
    # - texte=TEXTES_APERCU[partie]
    # - voix=voix
    # - nom_fichier=nom_fichier
    # - sous_dossier="previews"
    # Si `not resultat["succes"]` -> lever HTTPException(status_code=500, detail=...)
    
    if not chemin_cache.exists():
        resultat = generer_audio_mot(
            texte=TEXTES_APERCU[partie],
            voix=voix,
            nom_fichier=nom_fichier,
            sous_dossier="previews"
        )
        if not resultat["succes"] :
            raise HTTPException(status_code=500, detail= resultat["erreur"])
    
    # TODO 4 : Retourner `FileResponse(chemin_cache, media_type="audio/mpeg", headers={"Cache-Control": "public, max-age=86400"})`
    
    response = FileResponse(
    chemin_cache,
    media_type="audio/mpeg",
    headers={"Cache-Control" : "public, max-age=86400"}
    )
    
    return response


@router.post("/generer-lecon/")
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


@router.get("/progression/{task_id}")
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


@router.get("/telecharger/{task_id}")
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