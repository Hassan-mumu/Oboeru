import { afterEach, describe, expect, it, vi } from "vitest";
import { getDownloadUrl, getProgressionUrl, startGeneration } from "@/src/api/generation";
import { GenerationPayload } from "@/src/types/generation";
import { getPreviewAudioUrl } from "@/src/api/generation";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

const MOCK_PAYLOAD: GenerationPayload = {
  titre: "JLPT N5",
  source_import: "excel",
  colonne_source: "Japonais",
  colonne_traduction: "Français",
  lignes: [{ Japonais: "猫(ねこ)", Français: "chat" }],
  parametres_audio: {
    voix: "nova",
    volume: 100,
    vitesse: 1.0,
    silence: 1.5,
  },
  parametres_sortie: {
    utiliser_traduction: true,
    langue_traduction: "fr",
    format: "mp3",
  },
};

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("api/generation", () => {
  it("startGeneration envoie le payload avec credentials include et retourne task_id", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: vi.fn().mockResolvedValue({ task_id: "task-uuid-123" }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = await startGeneration(MOCK_PAYLOAD);

    expect(result).toEqual({ task_id: "task-uuid-123" });
    expect(fetchMock).toHaveBeenCalledWith(`${API_BASE_URL}/api/generer-lecon/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(MOCK_PAYLOAD),
    });
  });

  it("startGeneration lève une erreur si la réponse HTTP échoue (!response.ok)", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 500,
        json: vi.fn(),
      })
    );

    await expect(startGeneration(MOCK_PAYLOAD)).rejects.toThrow(
      "Impossible de démarrer la génération"
    );
  });

  it("startGeneration propage une erreur réseau si fetch échoue", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));

    await expect(startGeneration(MOCK_PAYLOAD)).rejects.toThrow("Failed to fetch");
  });

  it("getProgressionUrl construit l'URL SSE complète avec le taskId", () => {
    expect(getProgressionUrl("abc-123")).toBe(`${API_BASE_URL}/api/progression/abc-123`);
  });

  it("getDownloadUrl construit l'URL de téléchargement complète avec le taskId", () => {
    expect(getDownloadUrl("abc-123")).toBe(`${API_BASE_URL}/api/telecharger/abc-123`);
  });
});


describe("getPreviewAudioUrl", () => {
  it("construit les URLs d'aperçu avec la voix et la partie demandées", () => {
    const sourceUrl = getPreviewAudioUrl("nova", "source");
    const tradUrl = getPreviewAudioUrl("onyx", "traduction");

    expect(sourceUrl).toMatch(/\/test-tts\/\?.*voix=nova/);
    expect(sourceUrl).toMatch(/partie=source/);
    expect(tradUrl).toMatch(/\/test-tts\/\?.*voix=onyx/);
    expect(tradUrl).toMatch(/partie=traduction/);
  });
});