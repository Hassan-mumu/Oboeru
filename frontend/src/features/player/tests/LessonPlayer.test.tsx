import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LessonPlayer } from "@/src/features/player/components/LessonPlayer";
import { LeconDetail } from "@/src/types/lecons";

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

describe("LessonPlayer", () => {
  beforeEach(() => {
    MockAudio.instances = [];
    vi.useFakeTimers();
    vi.stubGlobal("Audio", MockAudio);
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

    // Aller jusqu'à la fin en enchaînant Play + Skips
    fireEvent.click(screen.getByRole("button", { name: /lancer la lecture/i }));
    const skipBtn = () =>
      screen.getByRole("button", { name: /passer à l'étape suivante/i });

    act(() => {
      fireEvent.click(skipBtn()); // mot 1 -> traduction
    });
    act(() => {
      fireEvent.click(skipBtn()); // mot 1 -> mot 2
    });
    act(() => {
      fireEvent.click(skipBtn()); // mot 2 -> traduction
    });
    act(() => {
      fireEvent.click(skipBtn()); // mot 2 -> completed
    });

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

});