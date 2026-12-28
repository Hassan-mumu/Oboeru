import os
from fastapi import APIRouter, Depends, Query, HTTPException, status
from fastapi.responses import FileResponse
from typing import Literal
import uuid
from sqlalchemy import func
from sqlalchemy.orm import Session, selectinload
from sqlalchemy.sql.functions import count

from models import Utilisateur, Mot, Lecon, Tag

from schemas.lecons import LeconResume, LeconDetail, MotLecteur
from schemas.tags import TagResponse, TagAssignation
from schemas.apprentissage import SessionCreate, SessionEnregistreeResponse

from database import get_db
from services.auth_services import get_current_user
from services.progression_services import enregistrer_session_lecon



router = APIRouter(prefix="/api/lecons", tags=["Leçons"])

def _recuperer_tags_utilisateur(db : Session, user_id, tags_id):
    ids_unique = list(dict.fromkeys(tags_id))
    if ids_unique == []:
        return []
    tags_uniques = db.query(Tag).filter(Tag.tag_id.in_(ids_unique),
                                        Tag.user_id == user_id).all()
    
    if len(tags_uniques) != len(ids_unique):
        raise HTTPException(status_code=404, detail="Un ou plusieurs tags sont introuvables.")
    return tags_uniques

@router.get("/", response_model=list[LeconResume])
def lister_mes_lecons(db : Session=Depends(get_db) ,
                      tag_id: uuid.UUID | None = Query(default=None),
                      current_user: Utilisateur = Depends(get_current_user),
                      search: str | None = Query(default=None, max_length=100),
                      format_export: Literal["mp3", "mp4"] | None = Query(default=None),
                      sort: Literal["date_desc", "date_asc", "titre_asc"] = Query(default="date_desc")
                      ):
    
    response:list[LeconResume] = []
    ordres_tri = {
    "date_desc": Lecon.date_creation.desc(),
    "date_asc": Lecon.date_creation.asc(),
    "titre_asc": func.lower(Lecon.titre).asc(),
    }
    query =  db.query(
        Lecon, count(Mot.mot_id)).outerjoin(
            Mot, Lecon.lecon_id == Mot.lecon_id).filter(
                Lecon.user_id == current_user.user_id)
    
    if search and search.strip():
        terme = search.strip()
        terme_echappe = (
            terme.replace("\\", "\\\\")
            .replace("%", "\\%")
            .replace("_", "\\_")
        )
        query = query.filter(Lecon.titre.ilike(f"%{terme_echappe}%", escape="\\"))
                    
    if format_export :
        query = query.filter(func.lower(Lecon.format_export) == format_export)
    
    if tag_id:
        query = query.filter(Lecon.tags.any(Tag.tag_id ==  tag_id))
    
    query = query.group_by(
                    Lecon.lecon_id).order_by(
                        ordres_tri[sort])
            
    resultats = query.options(selectinload(Lecon.tags)).all()
    
    for lecon, nb_mots in resultats :
        
        response.append(LeconResume(lecon_id=lecon.lecon_id,
                                    titre= lecon.titre,
                                    format_export= lecon.format_export,
                                    source_import=lecon.source_import,
                                    nb_ecoutes=lecon.nb_ecoutes,
                                    nb_mots=nb_mots,
                                    date_creation=lecon.date_creation,
                                    tags=[TagResponse.model_validate(t) for t in sorted(lecon.tags,key=lambda t: t.nom.lower())]
                                    ))
    
    return response

@router.put("/{lecon_id}/tags",response_model=list[TagResponse])
def assigner_tags_lecon(
    payload: TagAssignation,
    lecon_id: uuid.UUID,
    db_session: Session = Depends(get_db),
    current_user : Utilisateur = Depends(get_current_user)
):
    
    lecon = db_session.query(Lecon).filter(Lecon.lecon_id == lecon_id,
                                   Lecon.user_id == current_user.user_id).first()
    
    if not lecon:
        raise HTTPException(status_code=404, detail="Leçon introuvable.")
    
    tags = _recuperer_tags_utilisateur(db=db_session, user_id=current_user.user_id, tags_id=payload.tags_id)
    lecon.tags = tags
    db_session.commit()
    
    return sorted(lecon.tags, key=lambda t: t.nom.lower())



@router.put("/{lecon_id}/mots/{mot_id}/tags", response_model=list[TagResponse])
def assigner_tags_mot(
    lecon_id: uuid.UUID,
    mot_id: uuid.UUID,
    payload: TagAssignation,
    current_user: Utilisateur = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    
    mot : Mot | None = db.query(Mot).join(Lecon).filter(
        Mot.mot_id == mot_id,
        Mot.lecon_id == lecon_id,
        Lecon.user_id == current_user.user_id).first()
    
    if not mot:
        raise HTTPException(status_code=404, detail="Mot introuvable.")

    tags = _recuperer_tags_utilisateur(db=db, user_id=current_user.user_id, tags_id=payload.tags_id)
    mot.tags = tags
    db.commit()
    
    return sorted(mot.tags, key= lambda t: t.nom.lower())


@router.get("/{lecon_id}", response_model=LeconDetail)
def recuperer_detail_lecon(lecon_id : uuid.UUID,
                           db: Session = Depends(get_db),
                           current_user: Utilisateur = Depends(get_current_user)
):
    
    lecon = db.query(Lecon).options(
        selectinload(Lecon.tags), selectinload(Lecon.mots)).filter(
            Lecon.lecon_id == lecon_id, Lecon.user_id == current_user.user_id).first()
        
    if not lecon :
        raise HTTPException(status_code=404, detail="Leçon introuvable.")
    
    mots_trie = sorted(lecon.mots, key = lambda m: m.position)

    mots_lecteur = [ MotLecteur(mot_id=mot.mot_id,
                                mot_source=mot.mot_source,
                                mot_traduction=mot.mot_traduction,
                                position=mot.position,
                                a_audio_source=bool(mot.chemin_audio_source),
                                a_audio_traduction=bool(mot.chemin_audio_traduction),
                                ) for mot in mots_trie]
    
    lecon_detail = LeconDetail(lecon_id=lecon.lecon_id,
                               titre=lecon.titre,
                               format_export=lecon.format_export,
                               source_import=lecon.source_import,
                               nb_ecoutes=lecon.nb_ecoutes,
                               nb_mots=len(mots_lecteur),
                               date_creation=lecon.date_creation,
                               tags=[ TagResponse.model_validate(t) for t in sorted(lecon.tags, key= lambda t : t.nom.lower() )],
                               parametres_audio=lecon.parametres_audio or {},
                               parametres_sortie=lecon.parametres_sortie or {},
                               a_fichier_statique=bool(lecon.chemin_fichier_statique),
                               mots=mots_lecteur)
    
    return lecon_detail


@router.get("/{lecon_id}/mots/{mot_id}/audio/{type_audio}", response_class=FileResponse)
def recuperer_audio_mot(lecon_id: uuid.UUID,mot_id: uuid.UUID,
                        type_audio: Literal["source", "traduction"],
                        db: Session = Depends(get_db),
                        current_user: Utilisateur = Depends(get_current_user)
):
    
    mot = db.query(Mot
                   ).join(Lecon
                             ).filter(Mot.mot_id == mot_id,
                                      Mot.lecon_id == lecon_id,
                                      Lecon.user_id == current_user.user_id).first()
                             
    if not mot:
        raise HTTPException(status_code=404, detail="Mot introuvable.")
    
    chemin = mot.chemin_audio_source if type_audio == "source" else mot.chemin_audio_traduction
    
    if not chemin or not os.path.isfile(chemin):
        raise HTTPException(status_code=404, detail="Fichier audio introuvable.")
    
    return FileResponse(chemin, media_type="audio/mpeg")

@router.post("/{lecon_id}/sessions", response_model=SessionEnregistreeResponse , status_code=status.HTTP_201_CREATED,)
def sauvegarder_session_lecon(payload : SessionCreate ,
                              lecon_id :uuid.UUID,
                              db : Session = Depends(get_db),
                              current_user : Utilisateur = Depends(get_current_user)
):
    
    return enregistrer_session_lecon(db=db,
                                     user_id=current_user.user_id,
                                     lecon_id=lecon_id,
                                     payload=payload)
    