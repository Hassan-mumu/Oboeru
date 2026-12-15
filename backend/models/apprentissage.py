import uuid
from datetime import datetime
from sqlalchemy import Column, String, Integer, Float, Boolean, DateTime, Date, ForeignKey, UniqueConstraint
from sqlalchemy.dialects.postgresql import UUID, JSONB
from sqlalchemy.orm import relationship
from database import Base


class SessionApprentissage(Base):
    __tablename__ = "sessions_apprentissage"

    session_id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(UUID(as_uuid=True), ForeignKey("utilisateurs.user_id", ondelete="CASCADE"), nullable=False)
    lecon_id = Column(UUID(as_uuid=True), ForeignKey("lecons.lecon_id", ondelete="CASCADE"), nullable=True)
    mode = Column(String, nullable=False)  # 'actif', 'passif', 'ecrit', 'tmr'
    sens_revision = Column(String, default="source_vers_trad", nullable=False)
    date_debut = Column(DateTime, default=datetime.utcnow)
    date_fin = Column(DateTime, nullable=True)

    utilisateur = relationship("Utilisateur", back_populates="sessions")
    lecon = relationship("Lecon", back_populates="sessions")
    revisions = relationship("Revision", back_populates="session", cascade="all, delete-orphan")


class Revision(Base):
    __tablename__ = "revisions"

    revision_id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    session_id = Column(UUID(as_uuid=True), ForeignKey("sessions_apprentissage.session_id", ondelete="CASCADE"), nullable=False)
    mot_id = Column(UUID(as_uuid=True), ForeignKey("mots.mot_id", ondelete="CASCADE"), nullable=False)
    est_correct = Column(Boolean, nullable=False)
    texte_saisi = Column(String, nullable=True)
    date_revision = Column(DateTime, default=datetime.utcnow)

    session = relationship("SessionApprentissage", back_populates="revisions")
    mot = relationship("Mot", back_populates="revisions")


class Progression(Base):
    __tablename__ = "progressions"
    __table_args__ = (
        UniqueConstraint("user_id", "mot_id", name="uq_progression_user_mot"),
    )

    progression_id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(UUID(as_uuid=True), ForeignKey("utilisateurs.user_id", ondelete="CASCADE"), nullable=False)
    mot_id = Column(UUID(as_uuid=True), ForeignKey("mots.mot_id", ondelete="CASCADE"), nullable=False)
    pourcentage = Column(Float, default=2.5, nullable=False)
    intervalle_jours = Column(Integer, default=1, nullable=False)
    repetitions = Column(Integer, default=0, nullable=False)
    prochaine_revision = Column(DateTime, default=datetime.utcnow)

    utilisateur = relationship("Utilisateur", back_populates="progressions")
    mot = relationship("Mot", back_populates="progressions")


class Sommeil(Base):
    __tablename__ = "sommeil"

    sommeil_id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(UUID(as_uuid=True), ForeignKey("utilisateurs.user_id", ondelete="CASCADE"), nullable=False)
    date_nuit = Column(Date, nullable=False)
    score_sommeil = Column(Float, nullable=True)
    donnees_dispositif = Column(JSONB, nullable=True)

    utilisateur = relationship("Utilisateur", back_populates="sommeils")