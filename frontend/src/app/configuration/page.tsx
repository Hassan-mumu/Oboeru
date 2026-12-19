"use client";

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import VerificationDonnees from '@/src/features/configuration/components/VerificationDonnees';
import ParametresAudio from '@/src/features/configuration/components/ParametresAudio';
import ParametresSortie from '@/src/features/configuration/components/ParametresSortie';
import ModalChargement from '@/src/features/configuration/components/ModalChargement';
import { DonneesImportees } from '@/src/types/importation';
import { startGeneration, getProgressionUrl, getDownloadUrl } from '@/src/api/generation';

export default function ConfigurationPage() {
  const router = useRouter();
  const [donnees, setDonnees] = useState<DonneesImportees | null>(null);

  // --- 1. ÉTATS CENTRALISÉS POUR PARAMETRES AUDIO ---
  const [voix, setVoix] = useState<string>("nova");
  const [volume, setVolume] = useState<number>(100);
  const [vitesse, setVitesse] = useState<number>(110);
  const [silence, setSilence] = useState<number>(3);
  
  // --- 2. ÉTATS CENTRALISÉS POUR PARAMETRES SORTIE ---
  const [utiliserTraduction, setUtiliserTraduction] = useState<boolean>(true);
  const [langueTraduction, setLangueTraduction] = useState<string>("");

  // --- 3. ÉTAT POUR LE BOUTON GÉNÉRER ---
  const [isGenerating, setIsGenerating] = useState<boolean>(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      const savedData = sessionStorage.getItem('oboeru_data');
      if (savedData) {
        try {
          setDonnees(JSON.parse(savedData));
        } catch {
          sessionStorage.removeItem('oboeru_data');
          router.push('/');
        }
      } else {
        router.push('/');
      }
    }, 0);
    return () => clearTimeout(timer);
  }, [router]);

  // --- NOUVEAUX ÉTATS POUR LA PROGRESSION ---
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [progression, setProgression] = useState(0);
  const [messageProgression, setMessageProgression] = useState("");
  const [erreurProgression, setErreurProgression] = useState<string | null>(null);

  // --- NOUVELLE FONCTION DE GÉNÉRATION EN TEMPS RÉEL ---
  const handleGeneration = async () => {
    if (!donnees) return;
    
    // 1. On ouvre la modale et on réinitialise les compteurs
    setIsGenerating(true);
    setIsModalOpen(true);
    setProgression(0);
    setMessageProgression("Connexion au serveur...");
    setErreurProgression(null);

    const payload = {
      lignes: donnees.donnees,
      parametres_audio: { voix, volume, vitesse, silence },
      parametres_sortie: { utiliser_traduction: utiliserTraduction, langue_traduction: langueTraduction, format: "mp3" }
    };

    try {

      const {task_id} = await startGeneration(payload);

      // 3. On se branche sur le canal SSE pour écouter l'avancement
      const eventSource = new EventSource(getProgressionUrl(task_id));
      // À chaque fois que le backend "parle" :
      eventSource.onmessage = (event) => {
        const data = JSON.parse(event.data);

        if (data.erreur) {
          setErreurProgression(data.erreur);
          eventSource.close(); // On coupe la radio en cas d'erreur
          setIsGenerating(false);
          return;
        }

        // On met à jour la barre !
        setProgression(data.pourcentage);
        setMessageProgression(data.message);

        // 4. Si c'est à 100%, on télécharge le fichier
        if (data.termine) {
          eventSource.close(); // On coupe la connexion, c'est fini
          setIsGenerating(false);
          
          if (!data.erreur) {
            // lance le téléchargement automatiquement
            window.location.href = getDownloadUrl(task_id);
          }
        }
      };

      // Si la connexion coupe inopinément
      eventSource.onerror = () => {
        setErreurProgression("La connexion avec le serveur a été perdue.");
        eventSource.close();
        setIsGenerating(false);
      };

    } catch (err) {
        let messageProgression = "Une erreur est survenue.";
        if (err instanceof Error) {messageProgression = err.message;}
        setErreurProgression(messageProgression);
        setIsGenerating(false);
    }
  };

  if (!donnees) return null;

  return (
    <main className="min-h-screen bg-gray-50 p-8 pt-20">
      <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-8">
        
        {/* COLONNE GAUCHE */}
        <div className="flex flex-col">
          <VerificationDonnees donnees={donnees} />
        </div>

        {/* COLONNE DROITE */}
        <div className="flex flex-col gap-6">
          
          {/* Passage des Props à ParametresAudio */}
          <ParametresAudio 
            voix={voix} setVoix={setVoix}
            volume={volume} setVolume={setVolume}
            vitesse={vitesse} setVitesse={setVitesse}
            silence={silence} setSilence={setSilence}
          />
          
          {/* Passage des Props à ParametresSortie */}
          <ParametresSortie 
            utiliserTraduction={utiliserTraduction}
            setUtiliserTraduction={setUtiliserTraduction}
            langueTraduction={langueTraduction}
            setLangueTraduction={setLangueTraduction}
          />

          {/* LE BOUTON GÉNÉRER LA LEÇON */}
          <div className="flex justify-end pt-2">
            <button
              onClick={handleGeneration}
              disabled={isGenerating}
              className="px-8 py-3 bg-[#2a5b45] text-white font-bold rounded-lg hover:bg-[#1f4534] transition-colors shadow-md focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#2a5b45] disabled:bg-gray-400 disabled:cursor-not-allowed flex items-center gap-3"
            >
              {isGenerating ? (
                <>
                  <svg className="animate-spin h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  Génération en cours...
                </>
              ) : (
                "Générer la leçon"
              )}
            </button>
          </div>

        </div>

      </div>
      <ModalChargement 
        isOpen={isModalOpen}
        pourcentage={progression}
        message={messageProgression}
        erreur={erreurProgression}
        onFermer={() => {
          setIsModalOpen(false);
          if (progression === 100 && !erreurProgression) {
             router.push('/'); 
          }
        }}
      />
    </main>
  );
}