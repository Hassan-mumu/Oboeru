import os
import uuid
from datetime import datetime, timedelta, timezone

import bcrypt
import jwt
from dotenv import load_dotenv
from fastapi import Depends, HTTPException, Request, status
from sqlalchemy.orm import Session
from typing import Optional

from database import get_db
from models import Utilisateur

load_dotenv()

# Chargement de la configuration depuis .env
JWT_SECRET_KEY = os.getenv("JWT_SECRET_KEY")
if not JWT_SECRET_KEY:
    raise ValueError("La variable JWT_SECRET_KEY est manquante dans le fichier .env")

JWT_ALGORITHM = "HS256"
JWT_EXPIRE_MINUTES = int(os.getenv("JWT_EXPIRE_MINUTES", "1440"))
COOKIE_SECURE = os.getenv("COOKIE_SECURE", "false").lower() == "true"
COOKIE_NAME = "access_token"


def hash_password(plain_password: str) -> str:
    """Transforme un mot de passe en clair en hash Bcrypt (stockable en BDD)."""
    sel = bcrypt.gensalt(rounds=12)
    bytes_password = plain_password.encode("utf-8")
    hashed_password = bcrypt.hashpw(bytes_password, sel)
    return hashed_password.decode("utf-8")

def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Vérifie si un mot de passe en clair correspond au hash stocké en BDD."""
    pwd_encoded = plain_password.encode("utf-8")
    hashed_encoded = hashed_password.encode("utf-8")
    return bcrypt.checkpw(pwd_encoded, hashed_encoded)

def create_access_token(user_id: uuid.UUID, role: str) -> str:
    """Crée et signe un jeton JWT contenant l'ID utilisateur, son rôle et son expiration."""
    expiration_date = datetime.now(timezone.utc) + timedelta(minutes=JWT_EXPIRE_MINUTES)
    payload = {"sub" : str(user_id), "role" : role, "exp" : expiration_date }
    return jwt.encode(payload, JWT_SECRET_KEY, algorithm=JWT_ALGORITHM)


def get_current_user( request: Request, db: Session = Depends(get_db),) -> Utilisateur:
    """Lit le cookie JWT, vérifie sa validité et renvoie l'Utilisateur connecté."""
    
    cookie = request.cookies.get(COOKIE_NAME)
    if not cookie :
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Authentification requise.")
    
    try :
        payload = jwt.decode(cookie, JWT_SECRET_KEY, algorithms=[JWT_ALGORITHM])
        user_uuid = uuid.UUID(payload["sub"])
                        
    except (jwt.ExpiredSignatureError, jwt.InvalidTokenError, ValueError) as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Session expirée ou invalide.",
        ) from exc
        
    user = db.query(Utilisateur).filter(Utilisateur.user_id == user_uuid).first()
    if not user :
        raise HTTPException(status_code=401, detail="Utilisateur introuvable.")
    
    return user

def get_current_user_optional( request: Request, db: Session = Depends(get_db),) -> Optional[Utilisateur]:
    try:
        return get_current_user(request, db)
    except HTTPException :
        return None
