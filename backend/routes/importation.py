import pandas as pd
from fastapi import APIRouter, File, UploadFile

router = APIRouter(prefix="/api", tags=["Importation"])

@router.post("/upload")
async def upload_fichier(file: UploadFile = File(...)):
    try:
        extension = file.filename.split(".")[-1].lower()

        if extension == "csv":
            df = pd.read_csv(file.file, sep=None, engine="python", header=None)
        elif extension in ["xls", "xlsx"]:
            df = pd.read_excel(file.file, header=None)
        else:
            return {"erreur": f"Format non supporté ({extension})."}

        df = df.dropna(how="all", axis=0).dropna(how="all", axis=1)
        lignes_valides = df.dropna(thresh=2)

        if lignes_valides.empty:
            return {"erreur": "Le fichier semble vide ou ne contient pas au moins 2 colonnes."}

        index_entete = lignes_valides.index[0]
        df.columns = df.loc[index_entete]
        df = df.loc[index_entete + 1:]
        df = df.dropna(how="all")
        df = df.fillna("")

        data = df.to_dict(orient="records")

        return {
            "nom_fichier": file.filename,
            "colonnes_detectees": list(df.columns),
            "lignes_extraites": len(data),
            "donnees": data,
        }
    except Exception as e:
        return {"erreur": f"Impossible de lire le fichier: {str(e)}"}