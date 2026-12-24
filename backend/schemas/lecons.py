import uuid
from datetime import datetime
from pydantic import BaseModel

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