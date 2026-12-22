import io
import os
import pytest
from dotenv import load_dotenv
from fastapi.testclient import TestClient
from pydub import AudioSegment
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

load_dotenv()

TEST_DATABASE_URL = os.getenv("TEST_DATABASE_URL")
DEV_DATABASE_URL = os.getenv("DATABASE_URL")

if not TEST_DATABASE_URL:
    raise RuntimeError(
        "TEST_DATABASE_URL est absente de backend/.env. "
        "Ajoute-la avant de lancer pytest."
    )

if TEST_DATABASE_URL == DEV_DATABASE_URL or "test" not in TEST_DATABASE_URL.lower():
    raise RuntimeError(
        "Sécurité : TEST_DATABASE_URL doit pointer vers une base de test "
        "distincte (ex. oboeru_test_db) pour protéger la base de développement."
    )

# Import de l'application (enregistre aussi tous les modèles SQLAlchemy sur Base)
from database import Base, get_db
from main import app

test_engine = create_engine(TEST_DATABASE_URL)
TestingSessionLocal = sessionmaker(
    autocommit=False, autoflush=False, bind=test_engine
)


@pytest.fixture(scope="session", autouse=True)
def setup_test_database():
    """Crée les tables une fois au début de la suite, puis les supprime à la fin."""
    Base.metadata.drop_all(bind=test_engine)
    Base.metadata.create_all(bind=test_engine)
    yield
    Base.metadata.drop_all(bind=test_engine)
    test_engine.dispose()


@pytest.fixture()
def db_session():
    """Fournit une session SQLAlchemy propre et vide les tables après chaque test."""
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.rollback()
        for table in reversed(Base.metadata.sorted_tables):
            db.execute(table.delete())
        db.commit()
        db.close()


@pytest.fixture()
def client(db_session):
    """Client HTTP FastAPI branché sur la base de test via surcharge de get_db."""
    def override_get_db():
        try:
            yield db_session
        finally:
            pass

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


@pytest.fixture(scope="session")
def fake_mp3_bytes() -> bytes:
    """Génère un véritable segment MP3 silencieux (200 ms) en mémoire pour mocker OpenAI TTS."""
    buffer = io.BytesIO()
    AudioSegment.silent(duration=200).export(buffer, format="mp3")
    return buffer.getvalue()