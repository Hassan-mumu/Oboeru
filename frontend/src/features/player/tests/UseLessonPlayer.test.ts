import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useLessonPlayer } from "@/src/features/player/hooks/useLessonPlayer";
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
  removeAttribute = vi.fn((attr: string) => {
    if (attr === "src") {
      this.src = "";
    }
  });

  constructor() {
    MockAudio.instances.push(this);
  }
}

function makeLecon(overrides: Partial<LeconDetail> = {}): LeconDetail {
  return {
    lecon_id: "lecon-1",
    titre: "Vocabulaire Japonais",
    format_export: "mp3",
    source_import: "excel",
    nb_ecoutes: 0,
    nb_mots: 2,
    date_creation: "2026-12-20T10:00:00Z",
    tags: [],
    parametres_audio: { voix: "nova", volume: 80, vitesse: 1.25, silence: 3 },
    parametres_sortie: { utiliser_traduction: true },
    a_fichier_statique: false,
    mots: [
      {
        mot_id: "mot-1",
        mot_source: "こんにちは",
        mot_traduction: "Bonjour",
        position: 0,
        a_audio_source: true,
        a_audio_traduction: true,
      },
      {
        mot_id: "mot-2",
        mot_source: "ありがとう",
        mot_traduction: "Merci",
        position: 1,
        a_audio_source: true,
        a_audio_traduction: true,
      },
    ],
    ...overrides,
  };
}

describe("useLessonPlayer", () => {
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

  it("initialise le lecteur en phase idle avec un volume normalisé", () => {
    const { result } = renderHook(() => useLessonPlayer(makeLecon()));

    expect(result.current.phase).toBe("idle");
    expect(result.current.isPlaying).toBe(false);
    expect(result.current.currentIndex).toBe(0);
    expect(result.current.currentMot?.mot_source).toBe("こんにちは");
    expect(result.current.volume).toBe(0.8);
    expect(result.current.isMuted).toBe(false);
    expect(result.current.isTranslationVisible).toBe(false);
    expect(result.current.canGoPrevious).toBe(false);
    expect(result.current.canGoNext).toBe(true);
    expect(result.current.progressPercent).toBe(50);
  });

  it("enchaîne source -> attente -> traduction -> mot suivant -> fin de leçon", () => {
    const { result } = renderHook(() => useLessonPlayer(makeLecon()));

    // 1. Démarrage sur le mot 1 (source)
    act(() => {
      result.current.play();
    });

    expect(result.current.isPlaying).toBe(true);
    expect(result.current.phase).toBe("playing_source");
    expect(MockAudio.instances).toHaveLength(1);
    expect(MockAudio.instances[0].crossOrigin).toBe("use-credentials");
    expect(MockAudio.instances[0].playbackRate).toBe(1.25);
    expect(MockAudio.instances[0].src).toMatch(
      /\/api\/lecons\/lecon-1\/mots\/mot-1\/audio\/source$/
    );

    // 2. Fin audio source -> phase waiting
    act(() => {
      MockAudio.instances[0].onended?.();
    });
    expect(result.current.phase).toBe("waiting");
    expect(result.current.isTranslationVisible).toBe(false);

    // 3. Fin du silence (3s) -> phase playing_translation
    act(() => {
      vi.advanceTimersByTime(3000);
    });
    expect(result.current.phase).toBe("playing_translation");
    expect(result.current.isTranslationVisible).toBe(true);
    expect(MockAudio.instances).toHaveLength(2);
    expect(MockAudio.instances[1].src).toMatch(
      /\/api\/lecons\/lecon-1\/mots\/mot-1\/audio\/traduction$/
    );

    // 4. Fin audio traduction + transition (800ms) -> mot 2
    act(() => {
      MockAudio.instances[1].onended?.();
    });
    act(() => {
      vi.advanceTimersByTime(800);
    });
    expect(result.current.currentIndex).toBe(1);
    expect(result.current.phase).toBe("playing_source");

    // 5. Fin du dernier mot -> completed
    act(() => {
      MockAudio.instances[2].onended?.();
    });
    act(() => {
      vi.advanceTimersByTime(3000);
    });
    act(() => {
      MockAudio.instances[3].onended?.();
    });
    act(() => {
      vi.advanceTimersByTime(800);
    });

    expect(result.current.phase).toBe("completed");
    expect(result.current.isPlaying).toBe(false);
    expect(result.current.canGoPrevious).toBe(true);
  });

  it("met en pause en coupant l'audio courant et reprend proprement", () => {
    const { result } = renderHook(() => useLessonPlayer(makeLecon()));

    act(() => {
      result.current.play();
    });
    const firstAudio = MockAudio.instances[0];

    act(() => {
      result.current.pause();
    });

    expect(result.current.isPlaying).toBe(false);
    expect(result.current.phase).toBe("playing_source");
    expect(firstAudio.pause).toHaveBeenCalled();

    act(() => {
      result.current.togglePlayPause();
    });
    expect(result.current.isPlaying).toBe(true);
    expect(MockAudio.instances).toHaveLength(2);
  });

  it("skip révèle la traduction puis passe au mot suivant au second clic", () => {
    const { result } = renderHook(() => useLessonPlayer(makeLecon()));

    act(() => {
      result.current.play();
    });

    // Skip pendant playing_source -> révèle directement la traduction
    act(() => {
      result.current.skip();
    });
    expect(result.current.phase).toBe("playing_translation");
    expect(result.current.currentIndex).toBe(0);

    // Skip pendant playing_translation -> passe au mot suivant
    act(() => {
      result.current.skip();
    });
    expect(result.current.currentIndex).toBe(1);
    expect(result.current.phase).toBe("playing_source");
  });

  it("gère next, previous (y compris depuis completed), restart et stop", () => {
    const { result } = renderHook(() => useLessonPlayer(makeLecon()));

    act(() => {
      result.current.next();
    });
    expect(result.current.currentIndex).toBe(1);
    expect(result.current.phase).toBe("idle");

    // Borne supérieure : next ne dépasse pas le dernier mot
    act(() => {
      result.current.next();
    });
    expect(result.current.currentIndex).toBe(1);

    // Aller jusqu'à completed via skip
    act(() => {
      result.current.play();
    });
    act(() => {
      result.current.skip();
    });
    act(() => {
      result.current.skip();
    });
    expect(result.current.phase).toBe("completed");

    // Previous depuis completed revient sur le dernier mot (index 1)
    act(() => {
      result.current.previous();
    });
    expect(result.current.currentIndex).toBe(1);
    expect(result.current.phase).toBe("idle");

    // Previous une seconde fois revient sur le mot 0
    act(() => {
      result.current.previous();
    });
    expect(result.current.currentIndex).toBe(0);

    // Restart relance à 0 en lecture active
    act(() => {
      result.current.restart();
    });
    expect(result.current.currentIndex).toBe(0);
    expect(result.current.isPlaying).toBe(true);
    expect(result.current.phase).toBe("playing_source");

    // Stop réinitialise proprement
    act(() => {
      result.current.stop();
    });
    expect(result.current.isPlaying).toBe(false);
    expect(result.current.phase).toBe("idle");
    expect(result.current.currentIndex).toBe(0);
  });

  it("modifie le volume et le mode muet en direct sans recréer l'instance Audio", () => {
    const lecon = makeLecon();
    const { result } = renderHook(() => useLessonPlayer(lecon));

    act(() => {
      result.current.play();
    });
    expect(MockAudio.instances).toHaveLength(1);
    const activeAudio = MockAudio.instances[0];

    act(() => {
      result.current.setVolume(0.35);
    });
    expect(result.current.volume).toBe(0.35);
    expect(activeAudio.volume).toBe(0.35);
    expect(MockAudio.instances).toHaveLength(1);

    act(() => {
      result.current.toggleMute();
    });
    expect(result.current.isMuted).toBe(true);
    expect(activeAudio.volume).toBe(0);
    expect(MockAudio.instances).toHaveLength(1);

    // Augmenter le volume désactive automatiquement le mode muet
    act(() => {
      result.current.setVolume(0.6);
    });
    expect(result.current.isMuted).toBe(false);
    expect(activeAudio.volume).toBe(0.6);
  });

  it("continue la lecture en mode texte si un mot n'a pas de fichiers audio", () => {
    const leconSansAudio = makeLecon({
      mots: [
        {
          mot_id: "mot-1",
          mot_source: "Test",
          mot_traduction: "Essai",
          position: 0,
          a_audio_source: false,
          a_audio_traduction: false,
        },
      ],
    });

    const { result } = renderHook(() => useLessonPlayer(leconSansAudio));

    act(() => {
      result.current.play();
    });
    expect(MockAudio.instances).toHaveLength(0);
    expect(result.current.phase).toBe("playing_source");

    // Fallback source (1200ms) -> waiting
    act(() => {
      vi.advanceTimersByTime(1200);
    });
    expect(result.current.phase).toBe("waiting");

    // Silence (3000ms) -> playing_translation
    act(() => {
      vi.advanceTimersByTime(3000);
    });
    expect(result.current.phase).toBe("playing_translation");

    // Fallback traduction (2000ms) + transition mot suivant(800ms) -> completed
    act(() => {
      vi.advanceTimersByTime(2000 + 800);
    });
    expect(result.current.phase).toBe("completed");
  });

  it("ajuste silenceSeconds en direct sans recréer l'audio et applique la nouvelle durée", () => {
    const lecon = makeLecon();
    const { result } = renderHook(() => useLessonPlayer(lecon));

    act(() => {
      result.current.play();
    });
    expect(MockAudio.instances).toHaveLength(1);

    // Changement du silence pendant la lecture du mot source (bornage 0..10 vérifié)
    act(() => {
      result.current.setSilenceSeconds(15);
    });
    expect(result.current.silenceSeconds).toBe(10);

    act(() => {
      result.current.setSilenceSeconds(1.5);
    });
    expect(result.current.silenceSeconds).toBe(1.5);
    expect(MockAudio.instances).toHaveLength(1);

    // Fin du mot source -> attente de 1500ms (et non plus 3000ms)
    act(() => {
      MockAudio.instances[0].onended?.();
    });
    expect(result.current.phase).toBe("waiting");

    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(result.current.phase).toBe("waiting");

    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(result.current.phase).toBe("playing_translation");
  });

  it("enchaîne immédiatement vers la traduction quand silence vaut 0", () => {
    const leconSansSilence = makeLecon({
      parametres_audio: { voix: "nova", volume: 80, vitesse: 1, silence: 0 },
    });
    const { result } = renderHook(() => useLessonPlayer(leconSansSilence));

    act(() => {
      result.current.play();
    });
    act(() => {
      MockAudio.instances[0].onended?.();
    });
    act(() => {
      vi.advanceTimersByTime(0);
    });

    expect(result.current.phase).toBe("playing_translation");
  });
  
  it("décrémente waitingRemainingMs pendant la phase waiting puis révèle la traduction (US-402)", () => {
    const lecon = makeLecon(); // silence par défaut = 3s
    const { result } = renderHook(() => useLessonPlayer(lecon));

    act(() => {
      result.current.play();
    });
    act(() => {
      MockAudio.instances[0].onended?.();
    });

    expect(result.current.phase).toBe("waiting");
    expect(result.current.waitingTotalMs).toBe(3000);
    expect(result.current.waitingRemainingMs).toBe(3000);

    // Après 1,2 s -> il doit rester exactement 1800 ms
    act(() => {
      vi.advanceTimersByTime(1200);
    });
    expect(result.current.phase).toBe("waiting");
    expect(result.current.waitingRemainingMs).toBe(1800);
    expect(result.current.waitingTotalMs).toBe(3000);

    // Après les 1,8 s restantes -> fin du chrono et passage à la traduction
    act(() => {
      vi.advanceTimersByTime(1800);
    });
    expect(result.current.phase).toBe("playing_translation");
    expect(result.current.waitingRemainingMs).toBe(0);
    expect(result.current.waitingTotalMs).toBe(0);
  });

  it("fige le chronomètre en pause et reprend exactement là où il s'était arrêté", () => {
    const lecon = makeLecon();
    const { result } = renderHook(() => useLessonPlayer(lecon));

    act(() => {
      result.current.play();
    });
    act(() => {
      MockAudio.instances[0].onended?.();
    });

    // 1,2 s écoulées -> reste 1800 ms
    act(() => {
      vi.advanceTimersByTime(1200);
    });
    expect(result.current.waitingRemainingMs).toBe(1800);

    // Pause : même si 5 s passent, le chrono reste figé à 1800 ms
    act(() => {
      result.current.pause();
    });
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(result.current.isPlaying).toBe(false);
    expect(result.current.phase).toBe("waiting");
    expect(result.current.waitingTotalMs).toBe(3000);
    expect(result.current.waitingRemainingMs).toBe(1800);

    // Reprise : continue de 1800 ms vers 0 sans repartir de 3000 ms
    act(() => {
      result.current.play();
    });
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(result.current.phase).toBe("waiting");
    expect(result.current.waitingRemainingMs).toBe(800);

    act(() => {
      vi.advanceTimersByTime(800);
    });
    expect(result.current.phase).toBe("playing_translation");
    expect(result.current.waitingRemainingMs).toBe(0);
  });

  it("annule et réinitialise le chronomètre sur skip, navigation et stop", () => {
    const lecon = makeLecon();
    const { result } = renderHook(() => useLessonPlayer(lecon));

    // Cas 1 : Skip pendant le décompte
    act(() => {
      result.current.play();
    });
    act(() => {
      MockAudio.instances[0].onended?.();
    });
    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(result.current.waitingRemainingMs).toBe(2500);

    act(() => {
      result.current.skip();
    });
    expect(result.current.phase).toBe("playing_translation");
    expect(result.current.waitingTotalMs).toBe(0);
    expect(result.current.waitingRemainingMs).toBe(0);

    // Cas 2 : Navigation vers le mot suivant pendant le décompte
    act(() => {
      result.current.restart();
    });
    act(() => {
      MockAudio.instances[MockAudio.instances.length - 1].onended?.();
    });
    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(result.current.waitingRemainingMs).toBe(2500);

    act(() => {
      result.current.next();
    });
    expect(result.current.currentIndex).toBe(1);
    expect(result.current.phase).toBe("playing_source");
    expect(result.current.waitingTotalMs).toBe(0);
    expect(result.current.waitingRemainingMs).toBe(0);

    // Cas 3 : Stop coupe tout
    act(() => {
      MockAudio.instances[MockAudio.instances.length - 1].onended?.();
    });
    act(() => {
      result.current.stop();
    });
    expect(result.current.waitingTotalMs).toBe(0);
    expect(result.current.waitingRemainingMs).toBe(0);
  });

  it("laisse waitingTotalMs à 0 et enchaîne directement si silence vaut 0", () => {
    const leconSansSilence = makeLecon({
      parametres_audio: { voix: "nova", volume: 80, vitesse: 1, silence: 0 },
    });
    const { result } = renderHook(() => useLessonPlayer(leconSansSilence));

    act(() => {
      result.current.play();
    });
    act(() => {
      MockAudio.instances[0].onended?.();
    });

    expect(result.current.waitingTotalMs).toBe(0);
    expect(result.current.waitingRemainingMs).toBe(0);

    act(() => {
      vi.advanceTimersByTime(0);
    });
    expect(result.current.phase).toBe("playing_translation");
  });

  it("active et désactive le mode aléatoire sans altérer l'ordre initial (US-406)", () => {
    const randomSpy = vi.spyOn(Math, "random").mockReturnValue(0);
    try {
      const base = makeLecon();
      const motModele = base.mots[0];
      const lecon3Mots = makeLecon({
        mots: [
          { ...motModele, mot_id: "mot-1", mot_source: "Un", mot_traduction: "One" },
          { ...motModele, mot_id: "mot-2", mot_source: "Deux", mot_traduction: "Two" },
          { ...motModele, mot_id: "mot-3", mot_source: "Trois", mot_traduction: "Three" },
        ],
      });

      const { result } = renderHook(() => useLessonPlayer(lecon3Mots));

      expect(result.current.isShuffled).toBe(false);
      expect(result.current.currentMot?.mot_source).toBe("Un");

      // Activation du shuffle : ["Un", "Deux", "Trois"] -> ["Deux", "Trois", "Un"]
      act(() => {
        result.current.toggleShuffle();
      });

      expect(result.current.isShuffled).toBe(true);
      expect(result.current.currentIndex).toBe(0);
      expect(result.current.currentMot?.mot_source).toBe("Deux");
      // Le tableau d'origine reste intact
      expect(lecon3Mots.mots.map((m) => m.mot_source)).toEqual(["Un", "Deux", "Trois"]);

      // Désactivation : retour à l'ordre initial
      act(() => {
        result.current.toggleShuffle();
      });

      expect(result.current.isShuffled).toBe(false);
      expect(result.current.currentIndex).toBe(0);
      expect(result.current.currentMot?.mot_source).toBe("Un");
    } finally {
      randomSpy.mockRestore();
    }
  });

  it("nettoie le chronomètre et enchaîne sur playing_source si on bascule shuffle pendant la lecture", () => {
    const randomSpy = vi.spyOn(Math, "random").mockReturnValue(0);
    try {
      const lecon = makeLecon();
      const { result } = renderHook(() => useLessonPlayer(lecon));

      act(() => {
        result.current.play();
      });
      act(() => {
        MockAudio.instances[0].onended?.();
      });
      act(() => {
        vi.advanceTimersByTime(500);
      });

      expect(result.current.phase).toBe("waiting");
      expect(result.current.waitingRemainingMs).toBeGreaterThan(0);

      // Bascule en mode aléatoire en plein milieu du chronomètre
      act(() => {
        result.current.toggleShuffle();
      });

      expect(result.current.isShuffled).toBe(true);
      expect(result.current.isPlaying).toBe(true);
      expect(result.current.currentIndex).toBe(0);
      expect(result.current.phase).toBe("playing_source");
      expect(result.current.waitingTotalMs).toBe(0);
      expect(result.current.waitingRemainingMs).toBe(0);
    } finally {
      randomSpy.mockRestore();
    }
  });

  it("génère un nouveau mélange lorsqu'on clique sur restart en mode aléatoire", () => {
    const randomSpy = vi.spyOn(Math, "random").mockReturnValue(0);
    try {
      const base = makeLecon();
      const motModele = base.mots[0];
      const lecon3Mots = makeLecon({
        mots: [
          { ...motModele, mot_id: "mot-1", mot_source: "Un", mot_traduction: "One" },
          { ...motModele, mot_id: "mot-2", mot_source: "Deux", mot_traduction: "Two" },
          { ...motModele, mot_id: "mot-3", mot_source: "Trois", mot_traduction: "Three" },
        ],
      });

      const { result } = renderHook(() => useLessonPlayer(lecon3Mots));

      // 1er mélange (random = 0) -> ["Deux", "Trois", "Un"]
      act(() => {
        result.current.toggleShuffle();
      });
      expect(result.current.currentMot?.mot_source).toBe("Deux");

      // 2e mélange au restart : i=2 -> j=0 (["Trois", "Deux", "Un"]), i=1 -> j=1 (inchangé)
      randomSpy.mockReturnValueOnce(0).mockReturnValueOnce(0.99);
      act(() => {
        result.current.restart();
      });

      expect(result.current.isShuffled).toBe(true);
      expect(result.current.currentIndex).toBe(0);
      expect(result.current.phase).toBe("playing_source");
      expect(result.current.currentMot?.mot_source).toBe("Trois");
    } finally {
      randomSpy.mockRestore();
    }
  });

  it("ignore toggleShuffle sur une leçon contenant 0 ou 1 mot", () => {
    const base = makeLecon();
    const lecon1Mot = makeLecon({ mots: [base.mots[0]] });

    const { result } = renderHook(() => useLessonPlayer(lecon1Mot));

    act(() => {
      result.current.toggleShuffle();
    });

    expect(result.current.isShuffled).toBe(false);
    expect(result.current.currentIndex).toBe(0);
  });

  it("joue la traduction d'abord puis le mot source lorsque le mode inversé est actif (US-407)", () => {
    const { result } = renderHook(() => useLessonPlayer(makeLecon()));

    expect(result.current.isReversed).toBe(false);
    expect(result.current.canReverse).toBe(true);

    act(() => {
      result.current.toggleReverse();
    });
    expect(result.current.isReversed).toBe(true);

    // Phase 1 -> doit jouer audio/traduction
    act(() => {
      result.current.play();
    });
    expect(MockAudio.instances).toHaveLength(1);
    expect(MockAudio.instances[0].src).toMatch(
      /\/api\/lecons\/lecon-1\/mots\/mot-1\/audio\/traduction$/
    );

    // Fin piste 1 + silence (3s) -> Phase 2 -> doit jouer audio/source
    act(() => {
      MockAudio.instances[0].onended?.();
    });
    act(() => {
      vi.advanceTimersByTime(3000);
    });
    expect(result.current.phase).toBe("playing_translation");
    expect(MockAudio.instances).toHaveLength(2);
    expect(MockAudio.instances[1].src).toMatch(
      /\/api\/lecons\/lecon-1\/mots\/mot-1\/audio\/source$/
    );
  });

  it("conserve le mot courant et nettoie le chronomètre lors d'une bascule en cours de lecture", () => {
    const { result } = renderHook(() => useLessonPlayer(makeLecon()));

    act(() => {
      result.current.next();
    });
    act(() => {
      result.current.play();
    });
    act(() => {
      MockAudio.instances[0].onended?.();
    });
    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(result.current.currentIndex).toBe(1);
    expect(result.current.phase).toBe("waiting");
    expect(result.current.waitingRemainingMs).toBeGreaterThan(0);

    // Inversion en plein chrono -> reste sur l'indice 1, reset chrono, joue audio/traduction de mot-2
    act(() => {
      result.current.toggleReverse();
    });
    expect(result.current.isReversed).toBe(true);
    expect(result.current.currentIndex).toBe(1);
    expect(result.current.phase).toBe("playing_source");
    expect(result.current.waitingTotalMs).toBe(0);
    expect(result.current.waitingRemainingMs).toBe(0);
    expect(MockAudio.instances[MockAudio.instances.length - 1].src).toMatch(
      /\/api\/lecons\/lecon-1\/mots\/mot-2\/audio\/traduction$/
    );
  });

  it("conserve le mode inversé lors d'un shuffle, d'une navigation et d'un restart", () => {
    const { result } = renderHook(() => useLessonPlayer(makeLecon()));

    act(() => {
      result.current.toggleReverse();
    });
    act(() => {
      result.current.toggleShuffle();
    });
    expect(result.current.isReversed).toBe(true);

    act(() => {
      result.current.next();
    });
    expect(result.current.isReversed).toBe(true);

    act(() => {
      result.current.restart();
    });
    expect(result.current.isReversed).toBe(true);
  });

  it("désactive l'inversion si aucune traduction n'est disponible et gère les mots isolés sans traduction", () => {
    // Cas 1 : utiliser_traduction = false
    const leconSansTradConfig = makeLecon({
      parametres_sortie: { utiliser_traduction: false },
    });
    const { result: res1 } = renderHook(() =>
      useLessonPlayer(leconSansTradConfig)
    );
    expect(res1.current.canReverse).toBe(false);
    act(() => {
      res1.current.toggleReverse();
    });
    expect(res1.current.isReversed).toBe(false);

    // Cas 2 : tous les mots ont mot_traduction = null
    const base = makeLecon();
    const leconSansTradMots = makeLecon({
      mots: [
        {
          ...base.mots[0],
          mot_traduction: null,
          a_audio_traduction: false,
        },
      ],
    });
    const { result: res2 } = renderHook(() =>
      useLessonPlayer(leconSansTradMots)
    );
    expect(res2.current.canReverse).toBe(false);

    // Cas 3 : leçon mixte (mot 1 sans traduction, mot 2 avec traduction)
    const leconMixte = makeLecon({
      mots: [
        {
          ...base.mots[0],
          mot_id: "mot-sans-trad",
          mot_traduction: null,
          a_audio_traduction: false,
        },
        base.mots[1],
      ],
    });
    const { result: res3 } = renderHook(() => useLessonPlayer(leconMixte));
    expect(res3.current.canReverse).toBe(true);

    act(() => {
      res3.current.toggleReverse();
    });
    act(() => {
      res3.current.play();
    });
    // Sur le mot 1 sans traduction, doit jouer l'audio source malgré isReversed = true
    expect(MockAudio.instances[0].src).toMatch(
      /\/api\/lecons\/lecon-1\/mots\/mot-sans-trad\/audio\/source$/
    );
  });

  it("initialise l'auto-évaluation vide et ignore evaluateCurrentWord hors phase playing_translation (US-404)", () => {
    const { result } = renderHook(() => useLessonPlayer(makeLecon()));

    expect(result.current.evaluations).toEqual({});
    expect(result.current.currentEvaluation).toBeNull();
    expect(result.current.evaluationSummary).toEqual({
      correctCount: 0,
      incorrectCount: 0,
      evaluatedCount: 0,
      successRate: null,
    });

    // En idle, playing_source et waiting -> aucune évaluation ne doit être enregistrée
    act(() => {
      result.current.evaluateCurrentWord("correct");
    });
    expect(result.current.evaluationSummary.evaluatedCount).toBe(0);

    act(() => {
      result.current.play();
    });
    act(() => {
      result.current.evaluateCurrentWord("correct");
    });
    expect(result.current.phase).toBe("playing_source");
    expect(result.current.evaluationSummary.evaluatedCount).toBe(0);

    act(() => {
      MockAudio.instances[0].onended?.();
    });
    expect(result.current.phase).toBe("waiting");
    act(() => {
      result.current.evaluateCurrentWord("incorrect");
    });
    expect(result.current.phase).toBe("waiting");
    expect(result.current.evaluationSummary.evaluatedCount).toBe(0);
  });

  it("enregistre Vrai/Faux en playing_translation, enchaîne les mots et calcule le bilan final", () => {
    const { result } = renderHook(() => useLessonPlayer(makeLecon()));

    act(() => {
      result.current.play();
    });
    act(() => {
      result.current.skip();
    });
    expect(result.current.phase).toBe("playing_translation");

    // Mot 1 -> Vrai : enregistre et passe directement au mot 2
    act(() => {
      result.current.evaluateCurrentWord("correct");
    });
    expect(result.current.currentIndex).toBe(1);
    expect(result.current.phase).toBe("playing_source");
    expect(result.current.currentEvaluation).toBeNull();
    expect(result.current.evaluationSummary).toEqual({
      correctCount: 1,
      incorrectCount: 0,
      evaluatedCount: 1,
      successRate: 100,
    });

    // Mot 2 -> Faux : enregistre et termine la session
    act(() => {
      result.current.skip();
    });
    act(() => {
      result.current.evaluateCurrentWord("incorrect");
    });
    expect(result.current.phase).toBe("completed");
    expect(result.current.isPlaying).toBe(false);
    expect(result.current.evaluations).toEqual({
      "mot-1": "correct",
      "mot-2": "incorrect",
    });
    expect(result.current.evaluationSummary).toEqual({
      correctCount: 1,
      incorrectCount: 1,
      evaluatedCount: 2,
      successRate: 50,
    });
  });

  it("permet de modifier une évaluation sans doublon et conserve les scores avec Reverse et Shuffle", () => {
    const { result } = renderHook(() => useLessonPlayer(makeLecon()));

    // Évalue mot-1 en "incorrect" -> passe au mot-2
    act(() => {
      result.current.play();
    });
    act(() => {
      result.current.skip();
    });
    act(() => {
      result.current.evaluateCurrentWord("incorrect");
    });
    expect(result.current.evaluationSummary).toEqual({
      correctCount: 0,
      incorrectCount: 1,
      evaluatedCount: 1,
      successRate: 0,
    });

    // Bascule Reverse puis Shuffle -> les évaluations déjà saisies sont conservées
    act(() => {
      result.current.toggleReverse();
    });
    act(() => {
      result.current.toggleShuffle();
    });
    expect(result.current.evaluations["mot-1"]).toBe("incorrect");

    // Retour en ordre normal sur mot-1 -> currentEvaluation reflète le choix précédent
    act(() => {
      result.current.toggleShuffle();
    });
    expect(result.current.currentMot?.mot_id).toBe("mot-1");
    expect(result.current.currentEvaluation).toBe("incorrect");

    // Ré-évaluation en "correct" -> écrase l'ancien choix sans doublon
    act(() => {
      result.current.skip();
    });
    act(() => {
      result.current.evaluateCurrentWord("correct");
    });
    expect(result.current.evaluations).toEqual({ "mot-1": "correct" });
    expect(result.current.evaluationSummary).toEqual({
      correctCount: 1,
      incorrectCount: 0,
      evaluatedCount: 1,
      successRate: 100,
    });
  });

  it("réinitialise les évaluations lors d'un restart ou d'un stop", () => {
    const { result } = renderHook(() => useLessonPlayer(makeLecon()));

    act(() => {
      result.current.play();
    });
    act(() => {
      result.current.skip();
    });
    act(() => {
      result.current.evaluateCurrentWord("correct");
    });
    expect(result.current.evaluationSummary.evaluatedCount).toBe(1);

    // Restart remet le dictionnaire et le bilan à zéro
    act(() => {
      result.current.restart();
    });
    expect(result.current.evaluations).toEqual({});
    expect(result.current.currentEvaluation).toBeNull();
    expect(result.current.evaluationSummary).toEqual({
      correctCount: 0,
      incorrectCount: 0,
      evaluatedCount: 0,
      successRate: null,
    });

    // Nouvelle évaluation puis Stop -> remet également à zéro
    act(() => {
      result.current.skip();
    });
    act(() => {
      result.current.evaluateCurrentWord("incorrect");
    });
    expect(result.current.evaluationSummary.evaluatedCount).toBe(1);

    act(() => {
      result.current.stop();
    });
    expect(result.current.evaluations).toEqual({});
    expect(result.current.evaluationSummary.evaluatedCount).toBe(0);
    expect(result.current.evaluationSummary.successRate).toBeNull();
  });
});