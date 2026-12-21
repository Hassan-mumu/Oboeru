import uuid
from datetime import datetime
from typing import Literal, Optional
from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

VITESSES_AUTORISEES = {0.25, 0.5, 0.75, 1.0, 1.25, 1.5, 2.0}

class PreferencesGlobales(BaseModel):
    voix: Literal["nova", "alloy", "onyx"] = "nova"
    volume: int = Field(default=100, ge=0, le=100, multiple_of=5)
    vitesse: float = Field(default=1.0)
    silence: float = Field(default=3.0, ge=0.0, le=10.0, multiple_of=0.5)
    utiliser_traduction: bool = Field(default=True)
    langue_traduction: Literal["", "fr", "en"] = Field(default="")

    @field_validator("vitesse")
    @classmethod
    def valider_vitesse(cls, value: float) -> float:
        if value not in VITESSES_AUTORISEES:
            raise ValueError(
                "Vitesse invalide. Valeurs autorisées : 0.25, 0.5, 0.75, 1, 1.25, 1.5, 2."
            )
        return value


class UpdatePreferencesRequest(BaseModel):
    voix: Optional[Literal["nova", "alloy", "onyx"]] = None
    volume: Optional[int] = Field(default=None, ge=0, le=100, multiple_of=5)
    vitesse: Optional[float] = Field(default=None)
    silence: Optional[float] = Field(default=None, ge=0.0, le=10.0, multiple_of=0.5)
    utiliser_traduction: Optional[bool] = None
    langue_traduction: Optional[Literal["", "fr", "en"]] = None

    @field_validator("vitesse")
    @classmethod
    def valider_vitesse(cls, value: Optional[float]) -> Optional[float]:
        if value is not None and value not in VITESSES_AUTORISEES:
            raise ValueError(
                "Vitesse invalide. Valeurs autorisées : 0.25, 0.5, 0.75, 1, 1.25, 1.5, 2."
            )
        return value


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
    def normaliser_preferences(cls, value):
        if value is None:
            return {}
        if isinstance(value, dict):
            cleaned = dict(value)
            if isinstance(cleaned.get("volume"), (int, float)):
                vol = min(100, max(0, int(cleaned["volume"])))
                cleaned["volume"] = round(vol / 5) * 5
            if (
                isinstance(cleaned.get("vitesse"), (int, float))
                and cleaned["vitesse"] not in VITESSES_AUTORISEES
            ):
                cleaned["vitesse"] = 1.0
            return cleaned
        return value


class LoginRequest(BaseModel):
    email: EmailStr
    mot_de_passe: str = Field(min_length=1)


class UpdateProfileRequest(BaseModel):
    nom_complet: Optional[str] = Field(default=None, max_length=120)
    email: Optional[EmailStr] = None