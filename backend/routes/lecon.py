from fastapi import APIRouter, Depends, Query, HTTPException
from typing import Literal
import uuid
from sqlalchemy import func
from sqlalchemy.orm import Session, selectinload
from sqlalchemy.sql.functions import count

from models import Utilisateur, Mot, Lecon, Tag
from schemas.lecons import LeconResume
from schemas.tags import TagResponse, TagAssignation

from database import get_db
from services.auth_services import get_current_user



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