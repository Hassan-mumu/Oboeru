import uuid
from datetime import datetime
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Response, status
from pydantic import BaseModel, ConfigDict, EmailStr, Field
from sqlalchemy.orm import Session

from database import get_db
from models import Utilisateur
from services.auth_service import (
    COOKIE_NAME,
    COOKIE_SECURE,
    JWT_EXPIRE_MINUTES,
    create_access_token,
    hash_password,
    verify_password,
    get_current_user
)

router = APIRouter(prefix="/api/auth", tags=["Authentification"])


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


@router.post("/register", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest, response: Response, db: Session = Depends(get_db)):
    """Crée un compte apprenant (US-101), pose le cookie JWT HttpOnly et renvoie l'utilisateur."""    
    email_normalise = payload.email.strip().lower()

    user_exist = db.query(Utilisateur).filter(Utilisateur.email == email_normalise).first()
    if user_exist :
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Un compte existe déjà avec cette adresse e-mail.")
   
    new_user = Utilisateur(
        email=email_normalise,
        mot_de_passe=hash_password(payload.mot_de_passe),
        nom_complet=payload.nom_complet,
        role="apprenant"
    )

    db.add(new_user)
    db.commit()
    db.refresh(new_user)

    token = create_access_token(new_user.user_id, new_user.role)
    response.set_cookie(key=COOKIE_NAME,
                        value=token,
                        httponly=True,
                        secure=COOKIE_SECURE,
                        samesite="lax",
                        max_age=JWT_EXPIRE_MINUTES * 60,
                        path="/"
                        )
    
    return new_user

class LoginRequest(BaseModel):
    email: EmailStr
    mot_de_passe: str = Field(min_length=1)

@router.post("/login", response_model=UserResponse, status_code=status.HTTP_200_OK)
def login(payload: LoginRequest, response: Response, db: Session = Depends(get_db)):
    """Authentifie un utilisateur existant (US-102), pose le cookie JWT HttpOnly et renvoie son profil."""
    
    email_normalise = payload.email.strip().lower()
    user = db.query(Utilisateur).filter(Utilisateur.email == email_normalise).first()
    
    if not user or not verify_password(payload.mot_de_passe, user.mot_de_passe) :
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Adresse e-mail ou mot de passe incorrect.")

    token = create_access_token(user.user_id, user.role)
    response.set_cookie(key=COOKIE_NAME,
                        value=token,
                        httponly=True,
                        samesite='lax',
                        secure=COOKIE_SECURE,
                        max_age=JWT_EXPIRE_MINUTES * 60,
                        path="/"
                        )
    
    return user

@router.get("/me", response_model=UserResponse, status_code=status.HTTP_200_OK)
def get_me(current_user: Utilisateur = Depends(get_current_user)):
    """Retourne le profil de l'utilisateur actuellement authentifié (US-104)."""
    return current_user

@router.post("/logout", status_code=status.HTTP_200_OK)
def logout(response: Response):
    """Supprime le cookie de session JWT HttpOnly (US-104)."""
    response.delete_cookie(
        key=COOKIE_NAME,
        path="/",
        samesite="lax",
        secure=COOKIE_SECURE,
        httponly=True
    )

    return {"message": "Déconnexion réussie."}
    