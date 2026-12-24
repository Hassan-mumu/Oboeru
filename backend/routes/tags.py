from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func
import uuid
from sqlalchemy.orm import Session
from models import Tag, Utilisateur
from schemas.tags import TagResponse, TagCreate
from database import get_db
from services.auth_services import (get_current_user)


router = APIRouter(prefix="/api/tags", tags=["Tags"])

@router.get("/",response_model=list[TagResponse])
def get_tag(db_session: Session = Depends(get_db),
            current_user: Utilisateur = Depends(get_current_user)):
    
    query = db_session.query(
        Tag).filter(
            Tag.user_id == current_user.user_id).order_by(
                func.lower(Tag.nom).asc()).all()
            
    return query

@router.post("/", response_model=TagResponse, status_code=status.HTTP_201_CREATED)
def create_tag(  payload: TagCreate,
                db_session: Session = Depends(get_db),
                current_user: Utilisateur = Depends(get_current_user)
    ):
    
    tag_exist = db_session.query(Tag).filter(
        Tag.user_id == current_user.user_id, 
        func.lower(Tag.nom) == payload.nom.lower()).first()
    
    if tag_exist:
        raise HTTPException(status_code=409, detail="Un tag portant ce nom existe déjà.")
    
    new_tag : Tag = Tag(
        user_id=current_user.user_id,
        nom=payload.nom,
        couleur=payload.couleur)
    
    db_session.add(new_tag)
    db_session.commit()
    db_session.refresh(new_tag)
    
    return new_tag


@router.delete("/{tag_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_tag(tag_id: uuid.UUID,
              db_session: Session = Depends(get_db),
                current_user: Utilisateur = Depends(get_current_user)):
    
    tag_exist = db_session.query(Tag).filter(Tag.tag_id == tag_id,
                                             Tag.user_id == current_user.user_id).first()
    
    if not tag_exist:
        raise HTTPException(status_code=404, detail="Tag introuvable.")
    
    db_session.delete(tag_exist)
    db_session.commit()