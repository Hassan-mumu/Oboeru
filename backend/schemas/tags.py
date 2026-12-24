import uuid

from pydantic import BaseModel,ConfigDict, Field, field_validator

class TagCreate(BaseModel):
    nom: str = Field(min_length=1, max_length=30)
    couleur: str = Field(default="#2a5b45", pattern=r"^#[0-9A-Fa-f]{6}$")
    
    @field_validator("nom")
    @classmethod
    def is_empty(cls, value : str) -> str :
        trimmed_value = value.strip()
        if not trimmed_value:
            raise ValueError("Le tags est vide!")
        return trimmed_value
    
class TagResponse(BaseModel):
    model_config=ConfigDict(from_attributes=True)
    
    tag_id: uuid.UUID
    nom: str
    couleur: str
    
class TagAssignation(BaseModel):
    tags_id: list[uuid.UUID]   
    