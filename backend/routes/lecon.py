from fastapi import APIRouter, Depends, Query
from typing import Literal

from sqlalchemy import func
from sqlalchemy.orm import Session
from sqlalchemy.sql.functions import count

from models import Utilisateur, Mot, Lecon
from schemas.lecons import LeconResume

from database import get_db
from services.auth_services import get_current_user



router = APIRouter(prefix="/api/lecons", tags=["Leçons"])

@router.get("/", response_model=list[LeconResume])
def lister_mes_lecons(db : Session=Depends(get_db) ,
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
    
    query = query.group_by(
                    Lecon.lecon_id).order_by(
                        ordres_tri[sort])
            
    resultats = query.all()
    
    for lecon, nb_mots in resultats :
        
        response.append(LeconResume(lecon_id=lecon.lecon_id,
                                    titre= lecon.titre,
                                    format_export= lecon.format_export,
                                    source_import=lecon.source_import,
                                    nb_ecoutes=lecon.nb_ecoutes,
                                    nb_mots=nb_mots,
                                    date_creation=lecon.date_creation
                                    ))
    
    return response
