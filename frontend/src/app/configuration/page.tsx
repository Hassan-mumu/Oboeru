"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import VerificationDonnees from "@/src/features/configuration/components/VerificationDonnees";
import ParametresAudio from "@/src/features/configuration/components/ParametresAudio";
import ParametresSortie from "@/src/features/configuration/components/ParametresSortie";
import ModalChargement from "@/src/features/configuration/components/ModalChargement";
import Button from "@/src/components/ui/Button";
import PageLoader from "@/src/components/ui/PageLoader";
import { useAuth } from "@/src/features/auth/context/AuthContext";
import { PreferencesGlobales } from "@/src/types/auth";

import { DonneesImportees } from "@/src/types/importation";
import {GenerationPayload, ModeGeneration, ProgressionEvent } from "@/src/types/generation"

import { startGeneration, getProgressionUrl, getDownloadUrl,} from "@/src/api/generation";


export default function ConfigurationPage() {
  const router = useRouter();
  const { user, isLoading: isAuthLoading } = useAuth();
  const [donnees, setDonnees] = useState<DonneesImportees | null>(null);
  const [isLoadingData, setIsLoadingData] = useState<boolean>(true);

  useEffect(() => {
    const timer = setTimeout(() => {
      const savedData = sessionStorage.getItem("oboeru_data");
      if (savedData) {
        try {
          setDonnees(JSON.parse(savedData));
        } catch {
          sessionStorage.removeItem("oboeru_data");
          router.replace("/");
        }
      } else {
        router.replace("/");
      }
      setIsLoadingData(false);
    }, 0);

    return () => clearTimeout(timer);
  }, [router]);

  if (isLoadingData || isAuthLoading) {
    return <PageLoader message="Chargement de votre projet..." fullScreen />;
  }

  if (!donnees) {
    return null;
  }

  return (
    <ConfigurationContent
      key={user?.user_id ?? "guest"}
      donnees={donnees}
      initialPrefs={user?.preferences_globales}
    />
  );
}

interface ConfigurationContentProps {
  donnees: DonneesImportees;
  initialPrefs?: PreferencesGlobales;
}

function ConfigurationContent({
  donnees,
  initialPrefs,
}: ConfigurationContentProps) {
  const router = useRouter();

  const [nomProjet, setNomProjet] = useState(
      donnees.nom_fichier.replace(/\.[^/.]+$/, "")
    );
  const [sourceCol, setSourceCol] = useState<string>(
    donnees.colonnes_detectees[0] ?? ""
  );
  const [tradCol, setTradCol] = useState<string>(
    donnees.colonnes_detectees[1] ?? ""
  );

  // 1. États initialisés directement depuis les préférences globales (ou valeurs par défaut)
  const [voix, setVoix] = useState<string>(initialPrefs?.voix ?? "nova");
  const [volume, setVolume] = useState<number>(initialPrefs?.volume ?? 100);
  const [vitesse, setVitesse] = useState<number>(initialPrefs?.vitesse ?? 1);
  const [silence, setSilence] = useState<number>(initialPrefs?.silence ?? 3);

  // 2. États pour ParametresSortie
  const [utiliserTraduction, setUtiliserTraduction] = useState<boolean>(
    initialPrefs?.utiliser_traduction ?? true
  );
  const [langueTraduction, setLangueTraduction] = useState<string>(
    initialPrefs?.langue_traduction ?? ""
  );

  // 3. États pour la génération et la progression
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [progression, setProgression] = useState<number>(0);
  const [modeGeneration, setModeGeneration] = useState<ModeGeneration | undefined>(undefined);
  const [messageProgression, setMessageProgression] = useState<string>("");
  const [erreurProgression, setErreurProgression] = useState<string | null>(
    null
  );

  const handleGeneration = async () => {
    setIsGenerating(true);
    setIsModalOpen(true);
    setProgression(0);
    setModeGeneration(undefined)
    setMessageProgression("Connexion au serveur...");
    setErreurProgression(null);

    const extension = donnees.nom_fichier.split(".").pop()?.toLowerCase() 

    const payload : GenerationPayload = {
      titre: nomProjet.trim() || "Leçon Oboeru" ,
      source_import: extension === "csv" || extension === "txt" ? extension : "excel",
      colonne_source: sourceCol || undefined,
      colonne_traduction: tradCol || undefined,
      lignes: donnees.donnees,
      parametres_audio: { voix, volume, vitesse, silence },
      parametres_sortie: {
        utiliser_traduction: utiliserTraduction,
        langue_traduction: langueTraduction,
        format: "mp3",
      },
    };

    try {
      const { task_id } = await startGeneration(payload);
      const eventSource = new EventSource(getProgressionUrl(task_id));

      eventSource.onmessage = (event) => {
        const data : ProgressionEvent = JSON.parse(event.data);

        if (data.erreur) {
          setErreurProgression(data.erreur);
          eventSource.close();
          setIsGenerating(false);
          return;
        }

        setProgression(data.pourcentage);
        setMessageProgression(data.message);

        if (data.termine) {
          eventSource.close();
          setModeGeneration(data.mode)
          setIsGenerating(false);

          if (!data.erreur && data.mode === "statique") {
            window.location.href = getDownloadUrl(task_id);
          }
        }
      };

      eventSource.onerror = () => {
        setErreurProgression("La connexion avec le serveur a été perdue.");
        eventSource.close();
        setIsGenerating(false);
      };
    } catch (err) {
      let message = "Une erreur est survenue.";
      if (err instanceof Error) {
        message = err.message;
      }
      setErreurProgression(message);
      setIsGenerating(false);
    }
  };

  return (
    <main className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-2">
        {/* Colonne gauche */}
        <div className="flex flex-col">
          <VerificationDonnees 
            donnees={donnees}
            nomProjet={nomProjet}
            setNomProjet={setNomProjet}
            sourceCol={sourceCol}
            setSourceCol={setSourceCol}
            tradCol={tradCol}
            setTradCol={setTradCol}
          />
        </div>

        {/* Colonne droite */}
        <div className="flex flex-col gap-6">
          <ParametresAudio
            voix={voix}
            setVoix={setVoix}
            volume={volume}
            setVolume={setVolume}
            vitesse={vitesse}
            setVitesse={setVitesse}
            silence={silence}
            setSilence={setSilence}
          />

          <ParametresSortie
            utiliserTraduction={utiliserTraduction}
            setUtiliserTraduction={setUtiliserTraduction}
            langueTraduction={langueTraduction}
            setLangueTraduction={setLangueTraduction}
          />

          <div className="flex justify-end pt-2">
            <Button
              type="button"
              variant="primary"
              onClick={handleGeneration}
              isLoading={isGenerating}
              loadingText="Génération en cours..."
              className="w-full px-8 py-3 sm:w-auto"
            >
              Générer la leçon
            </Button>
          </div>
        </div>
      </div>

      <ModalChargement
        isOpen={isModalOpen}
        pourcentage={progression}
        mode={modeGeneration}
        message={messageProgression}
        erreur={erreurProgression}
        onFermer={() => {
          setIsModalOpen(false);
          if (progression === 100 && !erreurProgression) {
            router.push("/");
          }
        }}
      />
    </main>
  );
}