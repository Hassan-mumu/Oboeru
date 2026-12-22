from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy.sql.functions import count

from models import Utilisateur, Mot, Lecon
from schemas.lecons import LeconResume

from database import get_db
from services.auth_services import get_current_user



router = APIRouter(prefix="/api/lecons", tags=["Leçons"])

@router.get("/", response_model=list[LeconResume])
def lister_mes_lecons(db : Session=Depends(get_db) , current_user: Utilisateur = Depends(get_current_user)) :
    
    response:list[LeconResume] = []
    resultats =  db.query(
        Lecon, count(Mot.mot_id)).outerjoin(
            Mot, Lecon.lecon_id == Mot.lecon_id).filter(
                Lecon.user_id == current_user.user_id).group_by(
                    Lecon.lecon_id).order_by(
                        Lecon.date_creation.desc()).all()
                    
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
