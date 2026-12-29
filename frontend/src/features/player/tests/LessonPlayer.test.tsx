import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LessonPlayer } from "@/src/features/player/components/LessonPlayer";
import { LeconDetail } from "@/src/types/lecons";

import { saveLessonSession } from "@/src/api/lecons";

class MockAudio {
  static instances: MockAudio[] = [];

  src = "";
  crossOrigin: string | null = null;
  volume = 1;
  playbackRate = 1;
  onended: (() => void) | null = null;
  onerror: (() => void) | null = null;

  play = vi.fn(() => Promise.resolve());
  pause = vi.fn();
  removeAttribute = vi.fn();

  constructor() {
    MockAudio.instances.push(this);
  }
}

const leconMock: LeconDetail = {
  lecon_id: "lecon-401",
  titre: "Leçon Japonais",
  format_export: "mp3",
  source_import: "excel",
  nb_ecoutes: 1,
  nb_mots: 2,
  date_creation: "2026-12-20T10:00:00Z",
  tags: [],
  parametres_audio: { voix: "nova", volume: 100, vitesse: 1, silence: 2 },
  parametres_sortie: { utiliser_traduction: true },
  a_fichier_statique: false,
  mots: [
    {
      mot_id: "mot-1",
      mot_source: "おはよう",
      mot_traduction: "Bonjour",
      position: 0,
      a_audio_source: true,
      a_audio_traduction: true,
    },
    {
      mot_id: "mot-2",
      mot_source: "さようなら",
      mot_traduction: "Au revoir",
      position: 1,
      a_audio_source: true,
      a_audio_traduction: true,
    },
  ],
};

async function flushPromises() {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
}

vi.mock("@/src/api/lecons", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/src/api/lecons")>();
  return {
    ...actual,
    saveLessonSession: vi.fn(),
  };
});

const mockedSaveLessonSession = vi.mocked(saveLessonSession);

describe("LessonPlayer", () => {
  beforeEach(() => {
    MockAudio.instances = [];
    vi.useFakeTimers();
    vi.stubGlobal("Audio", MockAudio);
    mockedSaveLessonSession.mockReset();
    mockedSaveLessonSession.mockResolvedValue({
    session_id: "sess-1",
    lecon_id: leconMock.lecon_id,
    mode: "actif",
    sens_revision: "source_vers_trad",
    nb_revisions: 2,
    nb_correctes: 2,
    nb_ecoutes: 1,
    date_debut: "2026-04-01T10:00:00Z",
    date_fin: "2026-04-01T10:01:00Z",
});
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("affiche le titre, le premier mot et le compteur initial sans bouton Skip", () => {
    render(<LessonPlayer lecon={leconMock} onQuit={vi.fn()} />);

    expect(
      screen.getByRole("heading", { name: "Leçon Japonais" })
    ).toBeInTheDocument();
    expect(screen.getByText("おはよう")).toBeInTheDocument();
    expect(screen.getByText("Mot 1/2")).toBeInTheDocument();
    expect(
      screen.getByText("Appuyez sur Play pour démarrer")
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /passer à l'étape suivante/i })
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /télécharger l'audio/i })
    ).toBeDisabled();
  });

  it("pilote Play, Pause, Skip, Suivant et Précédent depuis l'interface", () => {
    render(<LessonPlayer lecon={leconMock} onQuit={vi.fn()} />);

    // Play
    fireEvent.click(screen.getByRole("button", { name: /lancer la lecture/i }));
    expect(
      screen.getByRole("button", { name: /mettre en pause/i })
    ).toBeInTheDocument();
    expect(screen.getByText("Écoute du mot...")).toBeInTheDocument();

    // Skip révèle la traduction du mot 1
    fireEvent.click(
      screen.getByRole("button", { name: /passer à l'étape suivante/i })
    );
    expect(screen.getByText("Bonjour")).toBeInTheDocument();

    // Pause
    fireEvent.click(screen.getByRole("button", { name: /mettre en pause/i }));
    expect(screen.getByText("Lecture en pause")).toBeInTheDocument();

    // Mot suivant puis Mot précédent
    fireEvent.click(screen.getByRole("button", { name: /mot suivant/i }));
    expect(screen.getByText("さようなら")).toBeInTheDocument();
    expect(screen.getByText("Mot 2/2")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /mot précédent/i }));
    expect(screen.getByText("おはよう")).toBeInTheDocument();
    expect(screen.getByText("Mot 1/2")).toBeInTheDocument();
  });

  it("répond aux raccourcis clavier (Espace, Flèche droite, Flèche gauche)", () => {
    render(<LessonPlayer lecon={leconMock} onQuit={vi.fn()} />);

    fireEvent.keyDown(window, { key: " " });
    expect(
      screen.getByRole("button", { name: /mettre en pause/i })
    ).toBeInTheDocument();

    fireEvent.keyDown(window, { key: "ArrowRight" });
    expect(screen.getByText("さようなら")).toBeInTheDocument();
    expect(screen.getByText("Mot 2/2")).toBeInTheDocument();

    fireEvent.keyDown(window, { key: "ArrowLeft" });
    expect(screen.getByText("おはよう")).toBeInTheDocument();
    expect(screen.getByText("Mot 1/2")).toBeInTheDocument();
  });

  it("gère le bouton muet et le curseur de volume", () => {
    render(<LessonPlayer lecon={leconMock} onQuit={vi.fn()} />);

    fireEvent.click(screen.getByRole("button", { name: /couper le son/i }));
    expect(
      screen.getByRole("button", { name: /réactiver le son/i })
    ).toBeInTheDocument();

    const volumeSlider = screen.getByLabelText("Volume");
    fireEvent.change(volumeSlider, { target: { value: "0.5" } });
    expect(
      screen.getByRole("button", { name: /couper le son/i })
    ).toBeInTheDocument();
  });

  it("coupe l'audio en cours et appelle onQuit au clic sur Quitter la session", () => {
    const onQuit = vi.fn();
    render(<LessonPlayer lecon={leconMock} onQuit={onQuit} />);

    fireEvent.click(screen.getByRole("button", { name: /lancer la lecture/i }));
    const activeAudio = MockAudio.instances[0];

    fireEvent.click(
      screen.getByRole("button", { name: /quitter la session/i })
    );

    expect(activeAudio.pause).toHaveBeenCalled();
    expect(onQuit).toHaveBeenCalledTimes(1);
  });

  it("affiche l'écran de fin de session et permet de recommencer", () => {
    render(<LessonPlayer lecon={leconMock} onQuit={vi.fn()} />);

    // Aller jusqu'à la fin en enchaînant Play -> Skip (révélation) -> Vrai (mot suivant)
    fireEvent.click(screen.getByRole("button", { name: /lancer la lecture/i }));
    const skipBtn = () =>
      screen.getByRole("button", { name: /passer à l'étape suivante/i });
    const trueBtn = () => screen.getByRole("button", { name: /^vrai$/i });

    fireEvent.click(skipBtn()); // mot 1 -> traduction
    fireEvent.click(trueBtn()); // mot 1 -> mot 2
    fireEvent.click(skipBtn()); // mot 2 -> traduction
    fireEvent.click(trueBtn()); // mot 2 -> completed

    expect(screen.getByText("Session terminée !")).toBeInTheDocument();
    expect(
      screen.getByText(/vous avez parcouru 2 mots dans cette leçon/i)
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /retour à mes médias/i })
    ).toHaveAttribute("href", "/mes-medias");

    // Recommencer relance sur le mot 1
    fireEvent.click(screen.getByRole("button", { name: /recommencer/i }));
    expect(screen.getByText("おはよう")).toBeInTheDocument();
    expect(screen.getByText("Mot 1/2")).toBeInTheDocument();
  });

  it("ouvre les paramètres du lecteur et ajuste le temps de silence en direct", () => {
    render(<LessonPlayer lecon={leconMock} onQuit={vi.fn()} />);

    fireEvent.click(
      screen.getByRole("button", { name: /paramètres du lecteur/i })
    );

    expect(
      screen.getByRole("dialog", { name: /paramètres du lecteur/i })
    ).toBeInTheDocument();
    expect(screen.getByText("2 sec")).toBeInTheDocument();

    const silenceSlider = screen.getByLabelText("Temps de silence en secondes");
    fireEvent.change(silenceSlider, { target: { value: "4.5" } });
    expect(screen.getByText("4.5 sec")).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: /fermer les paramètres/i })
    );
    expect(
      screen.queryByRole("dialog", { name: /paramètres du lecteur/i })
    ).not.toBeInTheDocument();
  });

  it("affiche le chronomètre pendant le silence, le fige à la pause puis révèle la traduction (US-402)", () => {
    vi.useFakeTimers();
    try {
      const leconChrono = {
        ...leconMock,
        parametres_audio: { ...leconMock.parametres_audio, silence: 3 },
        mots: [
          {
            ...leconMock.mots[0],
            mot_source: "Neko",
            mot_traduction: "Chat",
            a_audio_source: false,
            a_audio_traduction: false,
          },
        ],
      };

      render(<LessonPlayer lecon={leconChrono} onQuit={vi.fn()} />);

      // Démarrage via Espace -> phase playing_source (pas encore de chrono)
      fireEvent.keyDown(window, { code: "Space", key: " " });
      expect(screen.queryByRole("timer")).not.toBeInTheDocument();

      // Fin du mot source (FALLBACK_SOURCE_MS = 1200 ms) -> apparition du chrono à 3s
      act(() => {
        vi.advanceTimersByTime(1200);
      });
      expect(
        screen.getByRole("timer", { name: "Temps restant : 3 secondes" })
      ).toBeInTheDocument();

      // Après 1,1 s -> il reste 1900 ms, donc "2" affiché
      act(() => {
        vi.advanceTimersByTime(1100);
      });
      expect(
        screen.getByRole("timer", { name: "Temps restant : 2 secondes" })
      ).toBeInTheDocument();

      // Pause via Espace -> le chrono se fige sur 2 secondes (en pause)
      fireEvent.keyDown(window, { code: "Space", key: " " });
      act(() => {
        vi.advanceTimersByTime(5000);
      });
      expect(
        screen.getByRole("timer", {
          name: "Temps restant : 2 secondes (en pause)",
        })
      ).toBeInTheDocument();

      // Reprise via Espace + fin des 1900 ms restantes -> le chrono disparaît et la traduction s'affiche
      fireEvent.keyDown(window, { code: "Space", key: " " });
      act(() => {
        vi.advanceTimersByTime(1900);
      });
      expect(screen.queryByRole("timer")).not.toBeInTheDocument();
      expect(screen.getByText("Chat")).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it("n'affiche jamais de chronomètre quand le silence est configuré à 0 seconde", () => {
    vi.useFakeTimers();
    try {
      const leconSansSilence = {
        ...leconMock,
        parametres_audio: { ...leconMock.parametres_audio, silence: 0 },
        mots: [
          {
            ...leconMock.mots[0],
            mot_source: "Inu",
            mot_traduction: "Chien",
            a_audio_source: false,
            a_audio_traduction: false,
          },
        ],
      };

      render(<LessonPlayer lecon={leconSansSilence} onQuit={vi.fn()} />);

      fireEvent.keyDown(window, { code: "Space", key: " " });
      act(() => {
        vi.advanceTimersByTime(1200);
      });

      expect(screen.queryByRole("timer")).not.toBeInTheDocument();

      act(() => {
        vi.advanceTimersByTime(0);
      });
      expect(screen.queryByRole("timer")).not.toBeInTheDocument();
      expect(screen.getByText("Chien")).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it("bascule le mode aléatoire via le bouton Shuffle et met à jour le mot affiché (US-406)", () => {
    const randomSpy = vi.spyOn(Math, "random").mockReturnValue(0);
    try {
      const motModele = leconMock.mots[0];
      const lecon3Mots = {
        ...leconMock,
        mots: [
          { ...motModele, mot_id: "mot-1", mot_source: "Neko", mot_traduction: "Chat" },
          { ...motModele, mot_id: "mot-2", mot_source: "Inu", mot_traduction: "Chien" },
          { ...motModele, mot_id: "mot-3", mot_source: "Tori", mot_traduction: "Oiseau" },
        ],
      };

      render(<LessonPlayer lecon={lecon3Mots} onQuit={vi.fn()} />);

      expect(screen.getByText("Neko")).toBeInTheDocument();

      const shuffleBtn = screen.getByRole("button", {
        name: "Activer le mode aléatoire",
      });
      expect(shuffleBtn).toBeEnabled();
      expect(shuffleBtn).toHaveAttribute("aria-pressed", "false");

      // Activation -> ["Inu", "Tori", "Neko"]
      fireEvent.click(shuffleBtn);

      const activeBtn = screen.getByRole("button", {
        name: "Désactiver le mode aléatoire",
      });
      expect(activeBtn).toHaveAttribute("aria-pressed", "true");
      expect(screen.getByText("Inu")).toBeInTheDocument();

      // Désactivation -> retour sur "Neko"
      fireEvent.click(activeBtn);

      expect(
        screen.getByRole("button", { name: "Activer le mode aléatoire" })
      ).toHaveAttribute("aria-pressed", "false");
      expect(screen.getByText("Neko")).toBeInTheDocument();
    } finally {
      randomSpy.mockRestore();
    }
  });

  it("désactive le bouton Shuffle lorsque la leçon contient un seul mot", () => {
    const lecon1Mot = {
      ...leconMock,
      mots: [leconMock.mots[0]],
    };

    render(<LessonPlayer lecon={lecon1Mot} onQuit={vi.fn()} />);

    const shuffleBtn = screen.getByRole("button", {
      name: "Activer le mode aléatoire",
    });
    expect(shuffleBtn).toBeDisabled();
  });

  it("inverse l'affichage question/réponse via le bouton dédié (US-407)", () => {
    const motModele = leconMock.mots[0];
    const leconTest = {
      ...leconMock,
      parametres_sortie: { utiliser_traduction: true },
      mots: [
        {
          ...motModele,
          mot_id: "mot-1",
          mot_source: "こんにちは",
          mot_traduction: "Bonjour",
        },
      ],
    };

    render(<LessonPlayer lecon={leconTest} onQuit={vi.fn()} />);

    expect(screen.getByText("こんにちは")).toBeInTheDocument();

    const reverseBtn = screen.getByRole("button", {
      name: "Inverser le sens de révision",
    });
    expect(reverseBtn).toBeEnabled();
    expect(reverseBtn).toHaveAttribute("aria-pressed", "false");

    // Activation du sens inversé -> la traduction devient la question
    fireEvent.click(reverseBtn);

    const activeBtn = screen.getByRole("button", {
      name: "Revenir au sens normal",
    });
    expect(activeBtn).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("Bonjour")).toBeInTheDocument();

    // Lancement puis Skip -> le mot source est révélé en réponse
    fireEvent.keyDown(window, { code: "Space", key: " " });
    fireEvent.click(
      screen.getByRole("button", { name: "Passer à l'étape suivante" })
    );
    expect(screen.getByText("こんにちは")).toBeInTheDocument();
  });

  it("désactive le bouton d'inversion lorsque les traductions sont désactivées", () => {
    const leconSansTrad = {
      ...leconMock,
      parametres_sortie: { utiliser_traduction: false },
    };

    render(<LessonPlayer lecon={leconSansTrad} onQuit={vi.fn()} />);

    const reverseBtn = screen.getByRole("button", {
      name: "Inverser le sens de révision",
    });
    expect(reverseBtn).toBeDisabled();
  });

  it("affiche Vrai/Faux uniquement à la révélation, permet de modifier un choix et affiche le bilan final (US-404)", () => {
    const motModele = leconMock.mots[0];
    const lecon2Mots = {
      ...leconMock,
      parametres_sortie: { utiliser_traduction: true },
      mots: [
        { ...motModele, mot_id: "mot-1", mot_source: "こんにちは", mot_traduction: "Bonjour" },
        { ...motModele, mot_id: "mot-2", mot_source: "ありがとう", mot_traduction: "Merci" },
      ],
    };

    render(<LessonPlayer lecon={lecon2Mots} onQuit={vi.fn()} />);

    // En idle : pas de boutons Vrai/Faux
    expect(screen.queryByRole("button", { name: "Vrai" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Faux" })).not.toBeInTheDocument();

    // Lancement -> playing_source : Skip visible, Vrai/Faux toujours masqués
    fireEvent.click(screen.getByRole("button", { name: "Lancer la lecture" }));
    expect(screen.queryByRole("button", { name: "Vrai" })).not.toBeInTheDocument();

    // Révélation mot 1 -> Vrai/Faux remplacent Skip
    fireEvent.click(screen.getByRole("button", { name: "Passer à l'étape suivante" }));
    expect(screen.queryByRole("button", { name: "Passer à l'étape suivante" })).not.toBeInTheDocument();

    const btnVrai = screen.getByRole("button", { name: "Vrai" });
    const btnFaux = screen.getByRole("button", { name: "Faux" });
    expect(btnVrai).toHaveAttribute("aria-pressed", "false");
    expect(btnFaux).toHaveAttribute("aria-pressed", "false");

    // Clic sur Vrai -> passe au mot 2
    fireEvent.click(btnVrai);
    expect(screen.getByText("ありがとう")).toBeInTheDocument();

    // Retour sur le mot 1 -> le choix précédent ("Vrai") est présélectionné
    fireEvent.click(screen.getByRole("button", { name: "Mot précédent" }));
    fireEvent.click(screen.getByRole("button", { name: "Passer à l'étape suivante" }));
    expect(screen.getByRole("button", { name: "Vrai" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Faux" })).toHaveAttribute("aria-pressed", "false");

    // Modification du mot 1 en "Faux" -> repasse sur le mot 2
    fireEvent.click(screen.getByRole("button", { name: "Faux" }));

    // Évaluation du mot 2 en "Vrai" -> écran de fin avec bilan 50% (1 Vrai, 1 Faux)
    fireEvent.click(screen.getByRole("button", { name: "Passer à l'étape suivante" }));
    fireEvent.click(screen.getByRole("button", { name: "Vrai" }));

    expect(screen.getByText("Session terminée !")).toBeInTheDocument();
    expect(screen.getByLabelText("Bilan d'auto-évaluation")).toBeInTheDocument();
    expect(screen.getByText("50%")).toBeInTheDocument();
    expect(screen.getByText("2 sur 2 mots évalués")).toBeInTheDocument();
  });

  it("n'affiche pas de bilan trompeur (0%) si la session se termine en écoute mains libres", () => {
    vi.useFakeTimers();
    try {
      const motModele = leconMock.mots[0];
      const leconMainsLibres = {
        ...leconMock,
        parametres_audio: { ...leconMock.parametres_audio, silence: 0 },
        parametres_sortie: { utiliser_traduction: true },
        mots: [
          {
            ...motModele,
            mot_id: "mot-1",
            mot_source: "Test",
            mot_traduction: "Essai",
            a_audio_source: false,
            a_audio_traduction: false,
          },
        ],
      };

      render(<LessonPlayer lecon={leconMainsLibres} onQuit={vi.fn()} />);

      fireEvent.click(screen.getByRole("button", { name: "Lancer la lecture" }));

      // Fallback source (1200ms) -> silence 0ms -> fallback traduction (2000ms) + transition (800ms)
      act(() => {
        vi.advanceTimersByTime(1200);
      });
      act(() => {
        vi.advanceTimersByTime(0);
      });
      act(() => {
        vi.advanceTimersByTime(2800);
      });

      expect(screen.getByText("Session terminée !")).toBeInTheDocument();
      expect(screen.queryByLabelText("Bilan d'auto-évaluation")).not.toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it("n'affiche jamais les boutons Vrai/Faux sur une leçon sans traduction", () => {
    const leconSansTrad = {
      ...leconMock,
      parametres_sortie: { utiliser_traduction: false },
    };

    render(<LessonPlayer lecon={leconSansTrad} onQuit={vi.fn()} />);

    fireEvent.click(screen.getByRole("button", { name: "Lancer la lecture" }));
    expect(screen.queryByRole("button", { name: "Vrai" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Faux" })).not.toBeInTheDocument();
  });

  it("sauvegarde automatiquement en fin de session sans doublon au clic sur Quitter", async () => {
    const onQuit = vi.fn();
    render(<LessonPlayer lecon={leconMock} onQuit={onQuit} />);

    fireEvent.click(screen.getByRole("button", { name: /lancer la lecture/i }));
    const skipBtn = () =>
      screen.getByRole("button", { name: /passer à l'étape suivante/i });

    fireEvent.click(skipBtn());
    fireEvent.click(screen.getByRole("button", { name: /^vrai$/i }));
    fireEvent.click(skipBtn());
    fireEvent.click(screen.getByRole("button", { name: /^faux$/i }));

    await flushPromises();

    expect(mockedSaveLessonSession).toHaveBeenCalledTimes(1);
    expect(mockedSaveLessonSession).toHaveBeenCalledWith(
      leconMock.lecon_id,
      expect.objectContaining({
        sens_revision: "source_vers_trad",
        revisions: [
          { mot_id: leconMock.mots[0].mot_id, est_correct: true },
          { mot_id: leconMock.mots[1].mot_id, est_correct: false },
        ],
      })
    );
    expect(screen.getByText(/progression sauvegardée/i)).toBeInTheDocument();

    // Quitter après la fin ne doit PAS déclencher une 2e sauvegarde
    fireEvent.click(screen.getByRole("button", { name: /quitter la session/i }));
    expect(mockedSaveLessonSession).toHaveBeenCalledTimes(1);
    expect(onQuit).toHaveBeenCalledTimes(1);
  });

  it("sauvegarde les évaluations en cours lorsqu'on quitte avant la fin", () => {
    const onQuit = vi.fn();
    render(<LessonPlayer lecon={leconMock} onQuit={onQuit} />);

    fireEvent.click(screen.getByRole("button", { name: /lancer la lecture/i }));
    fireEvent.click(
      screen.getByRole("button", { name: /passer à l'étape suivante/i })
    );
    fireEvent.click(screen.getByRole("button", { name: /^vrai$/i }));

    // Sortie en plein milieu de la leçon
    fireEvent.click(screen.getByRole("button", { name: /quitter la session/i }));

    expect(mockedSaveLessonSession).toHaveBeenCalledTimes(1);
    expect(mockedSaveLessonSession).toHaveBeenCalledWith(
      leconMock.lecon_id,
      expect.objectContaining({
        revisions: [{ mot_id: leconMock.mots[0].mot_id, est_correct: true }],
      })
    );
    expect(onQuit).toHaveBeenCalledTimes(1);
  });

  it("n'envoie rien si l'apprenant quitte rapidement sans évaluer aucun mot", () => {
    const onQuit = vi.fn();
    render(<LessonPlayer lecon={leconMock} onQuit={onQuit} />);

    fireEvent.click(screen.getByRole("button", { name: /quitter la session/i }));

    expect(mockedSaveLessonSession).not.toHaveBeenCalled();
    expect(onQuit).toHaveBeenCalledTimes(1);
  });

  it("sauvegarde sur pagehide en cas de fermeture d'onglet sans doublon au démontage", () => {
    const { unmount } = render(
      <LessonPlayer lecon={leconMock} onQuit={vi.fn()} />
    );

    fireEvent.click(screen.getByRole("button", { name: /lancer la lecture/i }));
    fireEvent.click(
      screen.getByRole("button", { name: /passer à l'étape suivante/i })
    );
    fireEvent.click(screen.getByRole("button", { name: /^vrai$/i }));

    window.dispatchEvent(new Event("pagehide"));
    expect(mockedSaveLessonSession).toHaveBeenCalledTimes(1);

    // Le démontage juste après ne doit pas renvoyer la même session
    unmount();
    expect(mockedSaveLessonSession).toHaveBeenCalledTimes(1);
  });

  it("affiche un message discret si la sauvegarde échoue et permet une nouvelle sauvegarde après Recommencer", async () => {
    mockedSaveLessonSession.mockRejectedValueOnce(new Error("Erreur réseau"));

    render(<LessonPlayer lecon={leconMock} onQuit={vi.fn()} />);

    fireEvent.click(screen.getByRole("button", { name: /lancer la lecture/i }));
    const skipBtn = () =>
      screen.getByRole("button", { name: /passer à l'étape suivante/i });

    fireEvent.click(skipBtn());
    fireEvent.click(screen.getByRole("button", { name: /^vrai$/i }));
    fireEvent.click(skipBtn());
    fireEvent.click(screen.getByRole("button", { name: /^vrai$/i }));

    await flushPromises();

    expect(
      screen.getByText(/impossible d'enregistrer la progression/i)
    ).toBeInTheDocument();

    // Recommencer puis refaire une tentative doit bien sauvegarder la 2e session
    fireEvent.click(screen.getByRole("button", { name: /recommencer/i }));
    fireEvent.click(skipBtn());
    fireEvent.click(screen.getByRole("button", { name: /^faux$/i }));
    fireEvent.click(skipBtn());
    fireEvent.click(screen.getByRole("button", { name: /^vrai$/i }));

    await flushPromises();

    expect(mockedSaveLessonSession).toHaveBeenCalledTimes(3);
    expect(screen.getByText(/progression sauvegardée/i)).toBeInTheDocument();
  });

  it("évalue une réponse correcte en mode écrit, neutralise les raccourcis dans le champ et passe au mot suivant", () => {
    render(<LessonPlayer lecon={leconMock} onQuit={vi.fn()} />);

    fireEvent.click(screen.getByRole("button", { name: /activer le mode écrit/i }));
    fireEvent.click(screen.getByRole("button", { name: /lancer la lecture/i }));

    const input = screen.getByRole("textbox", { name: /votre réponse écrite/i });
    expect(input).toHaveFocus();

    // Les raccourcis clavier globaux ne doivent ni mettre en pause ni changer de mot pendant la saisie
    fireEvent.keyDown(input, { key: " " });
    fireEvent.keyDown(input, { key: "ArrowRight" });
    expect(screen.getByRole("button", { name: /mettre en pause/i })).toBeInTheDocument();
    expect(screen.getByText("Mot 1/2")).toBeInTheDocument();

    fireEvent.change(input, { target: { value: "  bonjour  " } });
    fireEvent.click(screen.getByRole("button", { name: /valider/i }));

    expect(screen.getByText(/correct !/i)).toBeInTheDocument();
    expect(screen.getByText("Bonjour")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /mettre en pause/i })).toBeInTheDocument();

    // Fin de l'audio de traduction + transition -> passage au mot 2 avec champ vidé
    act(() => {
      MockAudio.instances.at(-1)?.onended?.();
    });
    act(() => {
      vi.advanceTimersByTime(800);
    });

    expect(screen.getByText("さようなら")).toBeInTheDocument();
    expect(
      screen.getByRole("textbox", { name: /votre réponse écrite/i })
    ).toHaveValue("");
  });

  it("met en pause sur erreur, permet de corriger avec 'J'avais juste' et sauvegarde texte_saisi", async () => {
    render(<LessonPlayer lecon={leconMock} onQuit={vi.fn()} />);

    fireEvent.click(screen.getByRole("button", { name: /activer le mode écrit/i }));
    fireEvent.click(screen.getByRole("button", { name: /lancer la lecture/i }));

    // Mot 1 : bonne réponse
    fireEvent.change(
      screen.getByRole("textbox", { name: /votre réponse écrite/i }),
      { target: { value: "Bonjour" } }
    );
    fireEvent.click(screen.getByRole("button", { name: /valider/i }));

    act(() => {
      MockAudio.instances.at(-1)?.onended?.();
    });
    act(() => {
      vi.advanceTimersByTime(800);
    });

    // Mot 2 : mauvaise réponse -> pause automatique + affichage de la saisie
    fireEvent.change(
      screen.getByRole("textbox", { name: /votre réponse écrite/i }),
      { target: { value: "Salut" } }
    );
    fireEvent.click(screen.getByRole("button", { name: /valider/i }));

    expect(screen.getByText(/à revoir/i)).toBeInTheDocument();
    expect(screen.getByText("Salut")).toBeInTheDocument();
    expect(screen.getByText("Au revoir")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /lancer la lecture/i })).toBeInTheDocument();

    // Override manuel -> termine la leçon et sauvegarde avec est_correct: true et texte_saisi conservé
    fireEvent.click(screen.getByRole("button", { name: /j'avais juste/i }));

    await flushPromises();

    expect(screen.getByText(/session terminée/i)).toBeInTheDocument();
    expect(mockedSaveLessonSession).toHaveBeenCalledTimes(1);
    expect(mockedSaveLessonSession).toHaveBeenCalledWith(
      leconMock.lecon_id,
      expect.objectContaining({
        sens_revision: "source_vers_trad",
        revisions: [
          { mot_id: "mot-1", est_correct: true, texte_saisi: "Bonjour" },
          { mot_id: "mot-2", est_correct: true, texte_saisi: "Salut" },
        ],
      })
    );
  });

  it("marque un champ vide comme faux à l'expiration du chrono, met en pause et reprend au clic sur Continuer", () => {
    const onQuit = vi.fn();
    render(<LessonPlayer lecon={leconMock} onQuit={onQuit} />);

    fireEvent.click(screen.getByRole("button", { name: /activer le mode écrit/i }));
    fireEvent.click(screen.getByRole("button", { name: /lancer la lecture/i }));

    // Fin de l'audio source -> entrée en phase d'attente (2 secondes dans leconMock)
    act(() => {
      MockAudio.instances.at(-1)?.onended?.();
    });
    act(() => {
      vi.advanceTimersByTime(2000);
    });

    expect(screen.getByText(/à revoir/i)).toBeInTheDocument();
    expect(screen.getByText(/aucune réponse saisie/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /lancer la lecture/i })).toBeInTheDocument();

    // Continuer reprend la lecture sur le mot 2
    fireEvent.click(screen.getByRole("button", { name: /continuer/i }));
    expect(screen.getByText("さようなら")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /mettre en pause/i })).toBeInTheDocument();

    // Quitter sauvegarde bien texte_saisi: "" pour le mot 1
    fireEvent.click(screen.getByRole("button", { name: /quitter la session/i }));
    expect(mockedSaveLessonSession).toHaveBeenCalledWith(
      leconMock.lecon_id,
      expect.objectContaining({
        revisions: [{ mot_id: "mot-1", est_correct: false, texte_saisi: "" }],
      })
    );
    expect(onQuit).toHaveBeenCalledTimes(1);
  });

  it("compare contre le mot source lorsque le mode écrit est combiné au sens inversé", () => {
    render(<LessonPlayer lecon={leconMock} onQuit={vi.fn()} />);

    fireEvent.click(screen.getByRole("button", { name: /inverser le sens/i }));
    fireEvent.click(screen.getByRole("button", { name: /activer le mode écrit/i }));
    fireEvent.click(screen.getByRole("button", { name: /lancer la lecture/i }));

    expect(screen.getByText("Bonjour")).toBeInTheDocument();

    fireEvent.change(
      screen.getByRole("textbox", { name: /votre réponse écrite/i }),
      { target: { value: "おはよう" } }
    );
    fireEvent.click(screen.getByRole("button", { name: /valider/i }));

    expect(screen.getByText(/correct !/i)).toBeInTheDocument();
    expect(screen.getByText("おはよう")).toBeInTheDocument();
  });

  it("désactive le mode écrit lorsque la leçon n'utilise pas les traductions", () => {
    const leconSansTrad: LeconDetail = {
      ...leconMock,
      parametres_sortie: { utiliser_traduction: false },
    };

    render(<LessonPlayer lecon={leconSansTrad} onQuit={vi.fn()} />);

    expect(
      screen.getByRole("button", { name: /activer le mode écrit/i })
    ).toBeDisabled();
  });

  it("permet de couper le chronomètre en mode écrit pour répondre sans limite de temps", () => {
    render(<LessonPlayer lecon={leconMock} onQuit={vi.fn()} />);

    fireEvent.click(screen.getByRole("button", { name: /activer le mode écrit/i }));
    fireEvent.click(screen.getByRole("button", { name: /lancer la lecture/i }));

    fireEvent.click(screen.getByRole("button", { name: /couper le chronomètre/i }));

    // Fin de l'audio source + longue attente (10 secondes) -> aucune auto-soumission
    act(() => {
      MockAudio.instances.at(-1)?.onended?.();
    });
    act(() => {
      vi.advanceTimersByTime(10000);
    });

    expect(screen.getByText(/^temps libre$/i)).toBeInTheDocument();
    expect(screen.queryByText(/à revoir/i)).not.toBeInTheDocument();

    // L'apprenant peut soumettre quand il veut
    fireEvent.change(
      screen.getByRole("textbox", { name: /votre réponse écrite/i }),
      { target: { value: "Bonjour" } }
    );
    fireEvent.click(screen.getByRole("button", { name: /valider/i }));

    expect(screen.getByText(/correct !/i)).toBeInTheDocument();
  });

});