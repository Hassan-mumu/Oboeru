import uuid
from datetime import datetime
from typing import Optional
from pydantic import BaseModel, ConfigDict, EmailStr, Field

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
    preferences_globales: dict
    date_creation: datetime
    
    
class LoginRequest(BaseModel):
    email: EmailStr
    mot_de_passe: str = Field(min_length=1)
    
class UpdateProfileRequest(BaseModel):
    nom_complet: Optional[str] = Field(default=None, max_length=120)
    email: Optional[EmailStr] = None

