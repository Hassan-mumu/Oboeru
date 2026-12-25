import uuid
from datetime import datetime
from pydantic import BaseModel
from typing import Any

from schemas.tags import TagResponse

class LeconResume(BaseModel) :
    lecon_id: uuid.UUID
    titre: str
    format_export: str
    source_import: str
    nb_ecoutes: int
    nb_mots: int
    date_creation: datetime
    tags: list[TagResponse]
    
class MotLecteur(BaseModel) :
    mot_id: uuid.UUID
    mot_source: str
    mot_traduction: str | None = None
    position: int
    a_audio_source: bool
    a_audio_traduction: bool
    
    
class LeconDetail(LeconResume) :
    parametres_audio: dict[str, Any]
    parametres_sortie: dict[str, Any]
    a_fichier_statique: bool
    mots: list[MotLecteur] =  []