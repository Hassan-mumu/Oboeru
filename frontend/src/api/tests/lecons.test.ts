import { afterEach, describe, expect, it, vi } from "vitest";
import { getMesLecons, getLeconDetail, getMotAudioUrl } from "@/src/api/lecons";
import { LeconResume,LeconDetail } from "@/src/types/lecons";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

const MOCK_LECONS: LeconResume[] = [
  {
    lecon_id: "123e4567-e89b-12d3-a456-426614174001",
    titre: "Vocab_test",
    format_export: "mp3",
    source_import: "excel",
    nb_ecoutes: 0,
    nb_mots: 14,
    date_creation: "2026-12-21T12:00:00Z",
    tags: []
  },
  {
    lecon_id: "123e4567-e89b-12d3-a456-426614174002",
    titre: "JLPT N5 - Verbes",
    format_export: "mp4",
    source_import: "csv",
    nb_ecoutes: 3,
    nb_mots: 25,
    date_creation: "2026-12-20T12:00:00Z",
    tags: []
  },
];

function mockFetchJson(
  body: unknown,
  options: { ok?: boolean; status?: number } = {}
) {
  const { ok = true, status = ok ? 200 : 400 } = options;
  const fetchMock = vi.fn().mockResolvedValue({
    ok,
    status,
    json: vi.fn().mockResolvedValue(body),
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("api/lecons — getMesLecons", () => {
  it("appelle GET /api/lecons/ avec credentials include et retourne la liste des leçons", async () => {
    const fetchMock = mockFetchJson(MOCK_LECONS, { ok: true, status: 200 });

    const result = await getMesLecons();

    expect(result).toEqual(MOCK_LECONS);
    expect(fetchMock).toHaveBeenCalledWith(`${API_BASE_URL}/api/lecons/`, {
      method: "GET",
      credentials: "include",
    });
  });

  it("retourne un tableau vide quand l'utilisateur n'a aucune leçon", async () => {
    mockFetchJson([], { ok: true, status: 200 });

    const result = await getMesLecons();
    expect(result).toEqual([]);
  });

  it("lève une erreur de session expirée quand le serveur répond 401", async () => {
    mockFetchJson({ detail: "Non authentifié" }, { ok: false, status: 401 });

    await expect(getMesLecons()).rejects.toThrow(
      "Session expirée, veuillez vous reconnecter."
    );
  });

  it("lève le message exact du backend quand detail est une chaîne (ex: 500)", async () => {
    mockFetchJson(
      { detail: "Base de données temporairement indisponible." },
      { ok: false, status: 500 }
    );

    await expect(getMesLecons()).rejects.toThrow(
      "Base de données temporairement indisponible."
    );
  });

  it("lève le message par défaut quand detail est absent ou non textuel", async () => {
    mockFetchJson({ detail: [{ msg: "erreur" }] }, { ok: false, status: 500 });

    await expect(getMesLecons()).rejects.toThrow(
      "Impossible de charger vos médias."
    );
  });

  it("gère proprement une réponse d'erreur non-JSON (ex: 502 HTML) grâce au catch sur .json()", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 502,
      json: vi.fn().mockRejectedValue(new SyntaxError("Unexpected token <")),
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(getMesLecons()).rejects.toThrow(
      "Impossible de charger vos médias."
    );
  });
  
  it("construit la query string avec search (nettoyé et encodé), format_export et sort", async () => {
    const fetchMock = mockFetchJson(MOCK_LECONS, { ok: true, status: 200 });

    await getMesLecons({
      search: "  Japon & N5  ",
      format_export: "mp3",
      sort: "titre_asc",
    });

    expect(fetchMock).toHaveBeenCalledWith(
      `${API_BASE_URL}/api/lecons/?search=Japon+%26+N5&format_export=mp3&sort=titre_asc`,
      {
        method: "GET",
        credentials: "include",
      }
    );
  });

  it("ignore un paramètre search composé uniquement d'espaces", async () => {
    const fetchMock = mockFetchJson(MOCK_LECONS, { ok: true, status: 200 });

    await getMesLecons({ search: "    " });

    expect(fetchMock).toHaveBeenCalledWith(`${API_BASE_URL}/api/lecons/`, {
      method: "GET",
      credentials: "include",
    });
  });

  it("n'inclut dans l'URL que les filtres réellement renseignés", async () => {
    const fetchMock = mockFetchJson(MOCK_LECONS, { ok: true, status: 200 });

    await getMesLecons({ format_export: "mp4" });

    expect(fetchMock).toHaveBeenCalledWith(
      `${API_BASE_URL}/api/lecons/?format_export=mp4`,
      {
        method: "GET",
        credentials: "include",
      }
    );
  });
  it("ajoute tag_id dans la query string quand il est renseigné", async () => {
    const fetchMock = mockFetchJson(MOCK_LECONS, { ok: true, status: 200 });

    await getMesLecons({ tag_id: "tag-123" });

    expect(fetchMock).toHaveBeenCalledWith(
      `${API_BASE_URL}/api/lecons/?tag_id=tag-123`,
      {
        method: "GET",
        credentials: "include",
      }
    );
  });
});

describe("getLeconDetail", () => {
  const leconDetailMock : LeconDetail = {
    lecon_id: "lecon-401",
    titre: "Japonais JLPT N5",
    format_export: "mp3",
    source_import: "excel",
    nb_ecoutes: 2,
    nb_mots: 1,
    date_creation: "2026-12-20T10:00:00Z",
    tags: [],
    parametres_audio: { voix: "nova", silence: 3, volume: 80, vitesse: 1 },
    parametres_sortie: { utiliser_traduction: true },
    a_fichier_statique: false,
    mots: [
      {
        mot_id: "mot-1",
        mot_source: "ありがとう",
        mot_traduction: "Merci",
        position: 0,
        a_audio_source: true,
        a_audio_traduction: true,
      },
    ],
  };

  it("récupère le détail d'une leçon avec credentials: include", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => leconDetailMock,
    } as Response);

    const result = await getLeconDetail("lecon-401");

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringMatching(/\/api\/lecons\/lecon-401$/),
      { method: "GET", credentials: "include" }
    );
    expect(result).toEqual(leconDetailMock);
  });

  it("lève une erreur de session expirée sur un statut 401", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce({
      ok: false,
      status: 401,
      json: async () => ({ detail: "Non authentifié" }),
    } as Response);

    await expect(getLeconDetail("lecon-401")).rejects.toThrow(
      "Session expirée, veuillez vous reconnecter."
    );
  });

  it("remonte le champ detail du backend en cas de 404", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce({
      ok: false,
      status: 404,
      json: async () => ({ detail: "Leçon introuvable." }),
    } as Response);

    await expect(getLeconDetail("inconnue")).rejects.toThrow(
      "Leçon introuvable."
    );
  });

  it("lève un message générique si l'erreur serveur ne contient pas de detail", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce({
      ok: false,
      status: 500,
      json: async () => null,
    } as Response);

    await expect(getLeconDetail("lecon-401")).rejects.toThrow(
      /impossible de charger/i
    );
  });
});

describe("getMotAudioUrl", () => {
  it("construit les URLs audio source et traduction", () => {
    expect(getMotAudioUrl("lecon-1", "mot-2", "source")).toMatch(
      /\/api\/lecons\/lecon-1\/mots\/mot-2\/audio\/source$/
    );
    expect(getMotAudioUrl("lecon-1", "mot-2", "traduction")).toMatch(
      /\/api\/lecons\/lecon-1\/mots\/mot-2\/audio\/traduction$/
    );
  });
});