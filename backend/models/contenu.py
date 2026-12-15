import uuid
from datetime import datetime
from sqlalchemy import Column, String, Integer, DateTime, ForeignKey, Table
from sqlalchemy.dialects.postgresql import UUID, JSONB
from sqlalchemy.orm import relationship
from database import Base

lecon_tags = Table(
    "lecon_tags",
    Base.metadata,
    Column("lecon_id", UUID(as_uuid=True), ForeignKey("lecons.lecon_id", ondelete="CASCADE"), primary_key=True),
    Column("tag_id", UUID(as_uuid=True), ForeignKey("tags.tag_id", ondelete="CASCADE"), primary_key=True),
)

mot_tags = Table(
    "mot_tags",
    Base.metadata,
    Column("mot_id", UUID(as_uuid=True), ForeignKey("mots.mot_id", ondelete="CASCADE"), primary_key=True),
    Column("tag_id", UUID(as_uuid=True), ForeignKey("tags.tag_id", ondelete="CASCADE"), primary_key=True),
)


class Lecon(Base):
    __tablename__ = "lecons"

    lecon_id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(UUID(as_uuid=True), ForeignKey("utilisateurs.user_id", ondelete="CASCADE"), nullable=False)
    titre = Column(String, nullable=False)
    format_export = Column(String, default="mp3", nullable=False)
    source_import = Column(String, default="excel", nullable=False)
    nb_ecoutes = Column(Integer, default=0, nullable=False)
    parametres_audio = Column(JSONB, nullable=False)
    parametres_sortie = Column(JSONB, nullable=False)
    chemin_fichier_statique = Column(String, nullable=True)
    date_creation = Column(DateTime, default=datetime.utcnow)
    date_mise_a_jour = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    utilisateur = relationship("Utilisateur", back_populates="lecons")
    mots = relationship("Mot", back_populates="lecon", cascade="all, delete-orphan")
    sessions = relationship("SessionApprentissage", back_populates="lecon", cascade="all, delete-orphan")
    tags = relationship("Tag", secondary=lecon_tags, back_populates="lecons")


class Mot(Base):
    __tablename__ = "mots"

    mot_id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    lecon_id = Column(UUID(as_uuid=True), ForeignKey("lecons.lecon_id", ondelete="CASCADE"), nullable=False)
    mot_source = Column(String, nullable=False)
    mot_traduction = Column(String, nullable=True)
    position = Column(Integer, nullable=False)
    chemin_audio_source = Column(String, nullable=True)
    chemin_audio_traduction = Column(String, nullable=True)

    lecon = relationship("Lecon", back_populates="mots")
    revisions = relationship("Revision", back_populates="mot", cascade="all, delete-orphan")
    progressions = relationship("Progression", back_populates="mot", cascade="all, delete-orphan")
    tags = relationship("Tag", secondary=mot_tags, back_populates="mots")


class Tag(Base):
    __tablename__ = "tags"

    tag_id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(UUID(as_uuid=True), ForeignKey("utilisateurs.user_id", ondelete="CASCADE"), nullable=False)
    nom = Column(String, nullable=False)
    couleur = Column(String, default="#2a5b45", nullable=False)

    utilisateur = relationship("Utilisateur", back_populates="tags")
    lecons = relationship("Lecon", secondary=lecon_tags, back_populates="tags")
    mots = relationship("Mot", secondary=mot_tags, back_populates="tags")