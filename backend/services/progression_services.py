from datetime import datetime, timedelta, timezone
import uuid
from fastapi import HTTPException
from sqlalchemy.orm import Session

from models import Lecon, Mot
from models.apprentissage import Progression, Revision, SessionApprentissage
from schemas.apprentissage import SessionCreate, SessionEnregistreeResponse



def appliquer_sm2(progression: Progression, est_correct: bool, maintenant: datetime) -> None :
    
    if est_correct:
        if progression.repetitions == 0 :
            intervalle = 1
            
        elif progression.repetitions == 1 :
            intervalle = 6
            
        else: 
            intervalle = max(round(progression.intervalle_jours * progression.pourcentage),1)
            
        progression.intervalle_jours = intervalle
        progression.repetitions += 1
        
        progression.pourcentage = round(min(3.0, progression.pourcentage + 0.1), 2)
        
    elif not est_correct :
        progression.repetitions = 0
        progression.intervalle_jours = 1
        progression.pourcentage = round(max(1.3, progression.pourcentage - 0.2), 2)
        
    progression.prochaine_revision = maintenant + timedelta(days=progression.intervalle_jours)

# TODO 1 — Dans `enregistrer_session_lecon` (remplacer la ligne `mode = ...`)
# - Si `any(item.texte_saisi is not None for item in payload.revisions)` -> `mode = "ecrit"`
# - Sinon si `payload.revisions` -> `mode = "actif"`
# - Sinon -> `mode = "passif"`

def enregistrer_session_lecon(db: Session, user_id: uuid.UUID, lecon_id: uuid.UUID, payload: SessionCreate) -> SessionEnregistreeResponse :
    
    lecon = db.query(Lecon).filter(Lecon.user_id == user_id, Lecon.lecon_id == lecon_id).first()
    
    if not lecon :
        raise HTTPException(status_code=404, detail="Leçon introuvable.")
    
    mot_ids = [mot.mot_id for mot in payload.revisions]
    if payload.revisions != []:
        nb_mots_trouves = db.query(Mot).filter(Mot.lecon_id == lecon_id, Mot.mot_id.in_(mot_ids)).count()
        
        if len(mot_ids) != nb_mots_trouves :
            raise HTTPException(status_code=404, detail="Un ou plusieurs mots sont introuvables dans cette leçon.")
    
    mode = "ecrit" if any(item.texte_saisi is not None for item in payload.revisions) else "actif" if payload.revisions else "passif"
    maintenant = datetime.now(timezone.utc).replace(tzinfo=None)
    date_debut = maintenant - timedelta(seconds=payload.duree_ecoute_secondes)
    
    session = SessionApprentissage(
        user_id=user_id,
        lecon_id=lecon_id,
        mode=mode,
        sens_revision=payload.sens_revision,
        date_debut=date_debut,
        date_fin=maintenant
    )
    
    db.add(session)
    db.flush()
    if payload.revisions != [] :
        progression_existante = db.query(Progression).filter(Progression.user_id == user_id,Progression.mot_id.in_(mot_ids)).all()
        progression_par_mot = {p.mot_id: p for p in progression_existante}
        for item in payload.revisions :
            revision = Revision(session_id=session.session_id,
                                mot_id=item.mot_id,
                                est_correct=item.est_correct,
                                texte_saisi=item.texte_saisi,
                                date_revision=maintenant
            )
            
            db.add(revision) 
            is_in_progress = revision.mot_id in progression_par_mot
            if is_in_progress :
                progression =  progression_par_mot[revision.mot_id]
            else :
                progression = Progression(user_id=user_id, mot_id=item.mot_id, pourcentage=2.5, intervalle_jours=1,repetitions=0)
                db.add(progression)
                progression_par_mot[item.mot_id] = progression
            
            appliquer_sm2(progression, item.est_correct, maintenant)
            
    lecon.nb_ecoutes += 1
    db.commit()
    
    session_enregistree = SessionEnregistreeResponse(session_id=session.session_id,
                                                     lecon_id=lecon_id,
                                                     mode=mode,
                                                     sens_revision=payload.sens_revision,
                                                     nb_revisions=len(payload.revisions),
                                                     nb_correctes=len([mot for mot in payload.revisions if mot.est_correct]),
                                                     nb_ecoutes=lecon.nb_ecoutes,
                                                     date_debut=date_debut,
                                                     date_fin=maintenant
    )
    
    return session_enregistree