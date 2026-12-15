import os
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, declarative_base
from dotenv import load_dotenv

load_dotenv()

SQLALCHEMY_DATABASE_URL = os.getenv("DATABASE_URL")

# Création du moteur de connexion PostgreSQL
engine = create_engine(SQLALCHEMY_DATABASE_URL)

# Fabrique de sessions (chaque requête API ouvrira et fermera sa propre session)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

# Classe de base dont hériteront toutes nos tables dans models.py
Base = declarative_base()

# Fonction utilitaire (Dépendance FastAPI) pour injecter la base de données dans nos routes
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()