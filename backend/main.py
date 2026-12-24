import os
from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

load_dotenv()

from database import Base, engine
from routes.auth import router as auth_router
from routes.generation import router as generation_router
from routes.importation import router as importation_router
from routes.lecon import router as lecon_router
from routes.tags import router as tag_router

Base.metadata.create_all(bind=engine)

app = FastAPI(title="API Oboeru", version="1.0.0")

origines_autorisees = [
    os.getenv("FRONTEND_URL"),
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origines_autorisees,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Branchement des routes par domaine
app.include_router(importation_router)
app.include_router(generation_router)
app.include_router(auth_router)
app.include_router(lecon_router)
app.include_router(tag_router)