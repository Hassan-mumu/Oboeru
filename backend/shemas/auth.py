import uuid
from datetime import datetime
from typing import Optional, Literal
from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

class PreferencesGlobales(BaseModel):
    voix : Literal["nova", "alloy", "onyx"] = "nova"
    volume: int = Field(default=100, ge=0, le=200)
    vitesse: int = Field(default=110, ge=50, le=200)
    silence: float = Field(default=3.0, ge=0.0, le=10.0)
    utiliser_traduction: bool = Field(default=True)
    langue_traduction: Literal["","fr", "en"] = Field(default="")

class UpdatePreferencesRequest(BaseModel):
    voix : Optional[Literal["nova", "alloy", "onyx"]] = None
    volume: int = Field(default=None, ge=0, le=200)
    vitesse: int = Field(default=None, ge=50, le=200)
    silence: float = Field(default=None, ge=0.0, le=10.0)
    utiliser_traduction: Optional[bool] = None
    langue_traduction: Optional[Literal["","fr", "en"]] = None    

class RegisterRequest(BaseModel):
    email: EmailStr
    mot_de_passe: str = Field(min_length=8, max_length=72)
    nom_complet: Optional[str] = Field(default=None, max_length=120)

class UserResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    user_id: uuid.UUID
    email: EmailStr
    nom_complet: Optional[str]
    role: str
    plan_abonnement: str
    preferences_globales: PreferencesGlobales = Field(default_factory=PreferencesGlobales)
    date_creation: datetime
    
    @field_validator("preferences_globales", mode="before")
    @classmethod
    def converti_none_en_dict(cls, value):
        if value is None :
            return {}
        return value
    
class LoginRequest(BaseModel):
    email: EmailStr
    mot_de_passe: str = Field(min_length=1)
    
class UpdateProfileRequest(BaseModel):
    nom_complet: Optional[str] = Field(default=None, max_length=120)
    email: Optional[EmailStr] = None

