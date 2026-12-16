import uuid
from datetime import datetime
from sqlalchemy import Column, String, DateTime
from sqlalchemy.dialects.postgresql import UUID, JSONB
from sqlalchemy.orm import relationship
from database import Base


class Utilisateur(Base):
    __tablename__ = "utilisateurs"

    user_id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    email = Column(String, unique=True, index=True, nullable=False)
    mot_de_passe = Column(String, nullable=True)  # Nullable si SSO Google
    nom_complet = Column(String, nullable=True)
    role = Column(String, default="apprenant", nullable=False)
    sso_provider = Column(String, nullable=True)
    sso_id = Column(String, nullable=True)
    plan_abonnement = Column(String, default="gratuit", nullable=False)
    preferences_globales = Column(JSONB, default=dict)
    token_reinitialisation = Column(String, nullable=True)
    token_expiration = Column(DateTime, nullable=True)
    date_creation = Column(DateTime, default=datetime.utcnow)
    date_mise_a_jour = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    lecons = relationship("Lecon", back_populates="utilisateur", cascade="all, delete-orphan")
    tags = relationship("Tag", back_populates="utilisateur", cascade="all, delete-orphan")
    sessions = relationship("SessionApprentissage", back_populates="utilisateur", cascade="all, delete-orphan")
    progressions = relationship("Progression", back_populates="utilisateur", cascade="all, delete-orphan")
    sommeils = relationship("Sommeil", back_populates="utilisateur", cascade="all, delete-orphan")