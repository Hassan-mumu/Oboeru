import uuid
from datetime import datetime
from typing import Literal
from pydantic import BaseModel, Field, model_validator

class RevisionItemCreate(BaseModel) :
    mot_id: uuid.UUID
    est_correct: bool
    texte_saisi: str | None = None
    
class SessionCreate(BaseModel) :
    sens_revision: Literal["source_vers_trad", "trad_vers_source"] = "source_vers_trad"
    duree_ecoute_secondes: int = Field(default=0, ge=0, le=86400)
    revisions: list[RevisionItemCreate] = Field(default_factory=list)
    
    @model_validator(mode="after")
    def verifier_coherence(self, ) :
        
        if (not self.revisions and self.duree_ecoute_secondes == 0 ) :
            raise ValueError("interdit d'enregistrer une session totalement vide")
        
        mot_ids = [mot.mot_id for mot in self.revisions]
        if (len(mot_ids) != len(set(mot_ids))):
            raise ValueError("La liste des révisions contient des mots en doublon.")
        
        return self

class SessionEnregistreeResponse(BaseModel) :
    session_id : uuid.UUID
    lecon_id: uuid.UUID
    mode: Literal["actif", "passif", "ecrit", "tmr"]
    sens_revision: str
    nb_revisions: int
    nb_correctes: int
    nb_ecoutes: int
    date_debut: datetime
    date_fin: datetime