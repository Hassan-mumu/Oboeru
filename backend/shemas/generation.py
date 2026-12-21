from typing import Any, Dict, List, Optional
from pydantic import BaseModel


class ParametresAudio(BaseModel):
    voix: str
    volume: int
    vitesse: float
    silence: float


class ParametresSortie(BaseModel):
    utiliser_traduction: bool
    langue_traduction: Optional[str] = ""
    format: str


class GenerationPayload(BaseModel):
    titre: str = "Leçon Oboeru"
    source_import: str = "excel"
    colonne_source: Optional[str] = None
    colonne_traduction: Optional[str] = None
    lignes: List[Dict[str, Any]]
    parametres_audio: ParametresAudio
    parametres_sortie: ParametresSortie
