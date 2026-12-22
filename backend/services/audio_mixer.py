import os
import re
import math
import shutil
import uuid

from typing import Any, Callable, Dict, List, Optional
from pathlib import Path
from pydub import AudioSegment

from database import SessionLocal
from models.contenu import Lecon, Mot
from services.tts_services import generer_audio_mot
from services.metadata_services import ajouter_tags_mp3

def assembler_paire_audio(chemin_audio_1: str, chemin_audio_2: str, duree_silence_sec: float, nom_fichier_sortie: str):
    """
    Charge deux fichiers MP3, génère un silence de X secondes,F
    assemble le tout et exporte le résultat.
    """
    try:
        # Pydub travaille exclusivement en millisecondes. 
        # On convertit donc les secondes demandées par l'utilisateur.
        duree_silence_ms = int(duree_silence_sec * 1000)

        # 1. Chargement des pistes en mémoire
        audio_source = AudioSegment.from_mp3(chemin_audio_1)
        audio_traduction = AudioSegment.from_mp3(chemin_audio_2)

        # 2. Génération mathématique d'un "blanc" (un signal plat sans bruit de fond)
        silence = AudioSegment.silent(duration=duree_silence_ms)

        # 3. Assemblage des pistes (Concaténation)
        audio_final = audio_source + silence + audio_traduction

        # 4. Sauvegarde
        dossier_audio = Path("audio")
        dossier_audio.mkdir(exist_ok=True)
        chemin_complet = dossier_audio / nom_fichier_sortie

        # Export avec un bitrate standard pour la voix (qualité/poids optimal)
        audio_final.export(chemin_complet, format="mp3", bitrate="128k")

        return {"succes": True, "chemin": str(chemin_complet)}
    
    except Exception as e:
        return {"succes": False, "erreur": str(e)}
    
    
def nettoyer_texte(texte: str) -> str:
    if not isinstance(texte, str):
        return ""
    # Supprime les notes entre (), （）, [] et 【】
    texte_propre = re.sub(r"[\(（].*?[\)）]|\[.*?\]|【.*?】", "", texte, flags=re.DOTALL)
    # Transforme uniquement " / " (avec espaces) en virgule pour une pause fluide à l'oral
    texte_propre = re.sub(r"\s+/\s+", ", ", texte_propre)
    return re.sub(r"\s+", " ", texte_propre).strip()

def generer_export_statique(lignes: list,
                        voix: str,
                        volume: int,
                        vitesse: float,
                        silence_sec: float,
                        utiliser_trad: bool,
                        fichier_sortie: str="lecon_complete.mp3",
                        callback_progression=None
                        ):
    try:
        dossier_audio = Path("audio")
        dossier_audio.mkdir(exist_ok=True)
        
        piste_final = AudioSegment.empty()
        silence_reflexion = AudioSegment.silent(duration=int(silence_sec * 1000))
        silence_transition = AudioSegment.silent(duration=2000)
        
        fichiers_temporaires = []
        total_mots = len(lignes)
        
        for i, ligne in enumerate(lignes):
            valeurs = list(ligne.values())
            if len(valeurs) < 1:
                continue
                
            mot_source = nettoyer_texte(str(valeurs[0]))
            mot_trad = nettoyer_texte(str(valeurs[1])) if len(valeurs) > 1 else ""
            
            # --- Envoi de la progression (de 0% à 80%) ---
            if callback_progression:
                pourcentage = int((i / total_mots) * 80)
                callback_progression(pourcentage, f"Génération du mot {i+1}/{total_mots}...")

            temp_file_source = f"temp_src_{i}.mp3"
            res_source = generer_audio_mot(mot_source, voix, temp_file_source, vitesse)
            
            if res_source["succes"]:
                audio_source = AudioSegment.from_mp3(res_source["chemin"])
                bloc = audio_source + silence_reflexion
                fichiers_temporaires.append(res_source["chemin"])
                
                if utiliser_trad and mot_trad:
                    temp_file_trad = f"temp_trad_{i}.mp3"
                    res_trad = generer_audio_mot(mot_trad, voix, temp_file_trad, vitesse)
                    if res_trad["succes"]:
                        audio_trad = AudioSegment.from_mp3(res_trad["chemin"])
                        bloc += audio_trad
                        fichiers_temporaires.append(res_trad["chemin"])
                
                bloc += silence_transition
                piste_final += bloc
            else:
                print(f"Erreur de génération pour la ligne {i}")
                
        # --- Phase d'assemblage (80% à 90%) ---
        if callback_progression:
            callback_progression(85, "Assemblage et mixage final en cours...")

        if volume != 100:
            if volume == 0:
                piste_final = piste_final - 100
            else:
                changement_db = 20 * math.log10(volume / 100.0)
                piste_final = piste_final + changement_db
                
        chemin_complet = dossier_audio / fichier_sortie
        piste_final.export(chemin_complet, format="mp3", bitrate="128k")
        
        for fichier in fichiers_temporaires:
            if os.path.exists(fichier):
                os.remove(fichier)
                
        ajouter_tags_mp3(chemin_fichier=str(chemin_complet), titre_lecon="Leçon Oboeru")
        
        # --- NOUVEAU : Terminé (100%) ---
        if callback_progression:
            callback_progression(100, "Leçon générée avec succès !")

        return {"succes": True, "chemin": str(chemin_complet)}
        
    except Exception as e:
        if callback_progression:
            callback_progression(100, f"Erreur : {str(e)}")
        return {"succes": False, "erreur": str(e)}


def extraire_paire_mots(
    ligne: Dict[str, Any],
    colonne_source: Optional[str] = None,
    colonne_traduction: Optional[str] = None,
) -> tuple[str, str]:
    """Extrait proprement (mot_source, mot_traduction) selon les colonnes choisies (ou fallback sur les 2 premières)."""
    if colonne_source and colonne_source in ligne:
        brut_source = ligne.get(colonne_source) or ""
        brut_trad = (
            ligne.get(colonne_traduction ) or ""
            if colonne_traduction and colonne_traduction in ligne
            else ""
        )
    else:
        valeurs = list(ligne.values())
        brut_source = valeurs[0] if len(valeurs) > 0 else ""
        brut_trad = valeurs[1] if len(valeurs) > 1 else ""

    return nettoyer_texte(str(brut_source)).strip(), nettoyer_texte(str(brut_trad)).strip()


def generer_lecon_dynamique(
    user_id: uuid.UUID,
    titre: str,
    lignes: List[Dict[str, Any]],
    parametres_audio: Dict[str, Any],
    parametres_sortie: Dict[str, Any],
    source_import: str = "excel",
    colonne_source: Optional[str] = None,
    colonne_traduction: Optional[str] = None,
    callback_progression: Optional[Callable[[int, str], None]] = None,
) -> Dict[str, Any]:
    """
    Génère les fichiers MP3 individuels à vitesse neutre (1.0) dans `audio/lecons/{lecon_id}/`
    et persiste la Lecon + ses Mot ordonnés dans PostgreSQL.
    """
    lecon_id = uuid.uuid4()
    sous_dossier = f"lecons/{lecon_id}"
    dossier_lecon = Path("audio") / sous_dossier
    db = SessionLocal()

    try:
        
        lecon = Lecon(
            lecon_id=lecon_id,
            user_id=user_id,
            titre=titre.strip() or "Leçon Oboeru",
            format_export=parametres_sortie.get("format", "mp3"),
            source_import=source_import,
            parametres_audio=parametres_audio,
            parametres_sortie=parametres_sortie,
            chemin_fichier_statique=None
        )
        
        db.add(lecon)

        voix = parametres_audio.get("voix", "nova")
        utiliser_trad = parametres_sortie.get("utiliser_traduction", True)
        total_mots = len(lignes)
        position = 0
        
        for i, line in enumerate(lignes):
            mot_source, mot_traduction = extraire_paire_mots(line, colonne_source, colonne_traduction)
            if not mot_source :
                continue
            
            if callback_progression:
                pourcentage = int((i / total_mots) * 90)
                callback_progression(pourcentage, f"Génération du mot {i+1}/{total_mots}...")
            
            audio_source = generer_audio_mot(texte=mot_source,
                                            voix=voix,
                                            nom_fichier=f"mot_{position}_src.mp3",
                                            sous_dossier=sous_dossier)
            
            if not audio_source["succes"] :
                raise RuntimeError(audio_source["erreur"])
            
            chemin_audio_trad = None

            if utiliser_trad and mot_traduction:
                audio_traduction = generer_audio_mot(
                    texte=mot_traduction,
                    voix=voix,
                    nom_fichier=f"mot_{position}_trad.mp3",
                    sous_dossier=sous_dossier,
                )
                if not audio_traduction["succes"]:
                    raise RuntimeError(audio_traduction["erreur"])
                chemin_audio_trad = audio_traduction["chemin"]
                        
            paire = Mot(
                lecon_id=lecon_id,
                mot_source=mot_source,
                mot_traduction=mot_traduction or None,
                position=position,
                chemin_audio_source=audio_source["chemin"],
                chemin_audio_traduction=chemin_audio_trad 
            )
            
            db.add(paire)
            position+=1
                
        if position == 0:
            raise ValueError("Aucun mot valide trouvé dans le fichier.")
        
        if callback_progression:
            callback_progression(95, "Sauvegarde de la leçon en base de données...")
        db.commit()
        if callback_progression:
            callback_progression(100, "Leçon enregistrée avec succès !")
        
        return {"succes": True, "lecon_id": str(lecon_id)}

    except Exception as e:
        
        db.rollback()
        shutil.rmtree(dossier_lecon, ignore_errors=True)
        return {"succes": False, "erreur": str(e)}

        
    finally:
        db.close()
