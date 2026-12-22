import { afterEach, describe, expect, it, vi } from "vitest";
import {
  getMe,
  loginUser,
  logoutUser,
  registerUser,
  updatePreferences,
  updateProfile,
} from "@/src/api/auth";
import { UserResponse } from "@/src/types/auth";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

const MOCK_USER: UserResponse = {
  user_id: "123e4567-e89b-12d3-a456-426614174000",
  email: "alice@oboeru.be",
  nom_complet: "Alice Dupont",
  role: "apprenant",
  plan_abonnement: "gratuit",
  preferences_globales: {
    voix: "nova",
    volume: 100,
    vitesse: 1.0,
    silence: 3.0,
    utiliser_traduction: true,
    langue_traduction: "",
  },
  date_creation: "2026-12-22T15:00:00Z",
};

function mockFetchJson(body: unknown, options: { ok?: boolean; status?: number } = {}) {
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

describe("api/auth — registerUser", () => {
  it("envoie le payload avec credentials include et retourne l'utilisateur créé", async () => {
    const fetchMock = mockFetchJson(MOCK_USER, { ok: true, status: 201 });
    const payload = {
      email: "alice@oboeru.be",
      mot_de_passe: "Oboeru2026!",
      nom_complet: "Alice Dupont",
    };

    const result = await registerUser(payload);

    expect(result).toEqual(MOCK_USER);
    expect(fetchMock).toHaveBeenCalledWith(`${API_BASE_URL}/api/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(payload),
    });
  });

  it("lève le message exact du backend quand detail est une chaîne (409)", async () => {
    mockFetchJson(
      { detail: "Un compte existe déjà avec cette adresse e-mail." },
      { ok: false, status: 409 }
    );

    await expect(
      registerUser({ email: "alice@oboeru.be", mot_de_passe: "Oboeru2026!" })
    ).rejects.toThrow("Un compte existe déjà avec cette adresse e-mail.");
  });

  it("lève le message par défaut quand detail n'est pas une chaîne (422 tableau ou absent)", async () => {
    mockFetchJson({ detail: [{ msg: "validation error" }] }, { ok: false, status: 422 });

    await expect(
      registerUser({ email: "invalide", mot_de_passe: "123" })
    ).rejects.toThrow("Erreur lors de l'inscription");
  });
});

describe("api/auth — loginUser", () => {
  it("envoie les identifiants avec credentials include et retourne l'utilisateur", async () => {
    const fetchMock = mockFetchJson(MOCK_USER, { ok: true, status: 200 });
    const payload = { email: "alice@oboeru.be", mot_de_passe: "Oboeru2026!" };

    const result = await loginUser(payload);

    expect(result).toEqual(MOCK_USER);
    expect(fetchMock).toHaveBeenCalledWith(`${API_BASE_URL}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(payload),
    });
  });

  it("lève le message exact du backend en cas d'échec 401 avec detail string", async () => {
    mockFetchJson(
      { detail: "Adresse e-mail ou mot de passe incorrect." },
      { ok: false, status: 401 }
    );

    await expect(
      loginUser({ email: "alice@oboeru.be", mot_de_passe: "Faux!" })
    ).rejects.toThrow("Adresse e-mail ou mot de passe incorrect.");
  });

  it("lève le message par défaut si detail est absent ou non textuel", async () => {
    mockFetchJson({}, { ok: false, status: 500 });

    await expect(
      loginUser({ email: "alice@oboeru.be", mot_de_passe: "Faux!" })
    ).rejects.toThrow("Erreur lors de la connexion");
  });
});

describe("api/auth — getMe", () => {
  it("retourne le profil utilisateur quand la session est valide (200)", async () => {
    const fetchMock = mockFetchJson(MOCK_USER, { ok: true, status: 200 });

    const result = await getMe();

    expect(result).toEqual(MOCK_USER);
    expect(fetchMock).toHaveBeenCalledWith(`${API_BASE_URL}/api/auth/me`, {
      method: "GET",
      credentials: "include",
    });
  });

  it("retourne null sans lever d'erreur si le serveur répond 401", async () => {
    mockFetchJson({ detail: "Non authentifié" }, { ok: false, status: 401 });

    const result = await getMe();
    expect(result).toBeNull();
  });

  it("lève une erreur pour un statut d'échec autre que 401 (ex: 500)", async () => {
    mockFetchJson({ detail: "Erreur interne" }, { ok: false, status: 500 });

    await expect(getMe()).rejects.toThrow("Impossible de récupérer la session.");
  });
});

describe("api/auth — logoutUser", () => {
  it("appelle POST /api/auth/logout avec credentials include et réussit", async () => {
    const fetchMock = mockFetchJson({ message: "Déconnexion réussie." }, { ok: true, status: 200 });

    await expect(logoutUser()).resolves.toBeUndefined();
    expect(fetchMock).toHaveBeenCalledWith(`${API_BASE_URL}/api/auth/logout`, {
      method: "POST",
      credentials: "include",
    });
  });

  it("lève une erreur si la déconnexion échoue côté serveur", async () => {
    mockFetchJson({}, { ok: false, status: 500 });

    await expect(logoutUser()).rejects.toThrow("Erreur lors de la déconnexion.");
  });
});

describe("api/auth — updateProfile", () => {
  it("envoie un PATCH /api/auth/me et retourne l'utilisateur mis à jour", async () => {
    const updated = { ...MOCK_USER, nom_complet: "Alice Vroman" };
    const fetchMock = mockFetchJson(updated, { ok: true, status: 200 });

    const result = await updateProfile({ nom_complet: "Alice Vroman" });

    expect(result).toEqual(updated);
    expect(fetchMock).toHaveBeenCalledWith(`${API_BASE_URL}/api/auth/me`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ nom_complet: "Alice Vroman" }),
    });
  });

  it("lève detail directement si c'est une chaîne (ex: 409 e-mail déjà pris)", async () => {
    mockFetchJson(
      { detail: "Cette adresse e-mail est déjà utilisée." },
      { ok: false, status: 409 }
    );

    await expect(updateProfile({ email: "pris@oboeru.be" })).rejects.toThrow(
      "Cette adresse e-mail est déjà utilisée."
    );
  });

  it("extrait le premier message Pydantic quand detail est un tableau (422)", async () => {
    mockFetchJson(
      { detail: [{ msg: "value is not a valid email address" }] },
      { ok: false, status: 422 }
    );

    await expect(updateProfile({ email: "pas-un-email" })).rejects.toThrow(
      "value is not a valid email address"
    );
  });

  it("lève le message par défaut si detail est absent ou tableau vide", async () => {
    mockFetchJson({ detail: [] }, { ok: false, status: 422 });

    await expect(updateProfile({ nom_complet: "Test" })).rejects.toThrow(
      "Erreur lors de la mise à jour du profil."
    );
  });
});

describe("api/auth — updatePreferences", () => {
  it("envoie un PATCH /api/auth/me/preferences et retourne l'utilisateur mis à jour", async () => {
    const updated = {
      ...MOCK_USER,
      preferences_globales: { ...MOCK_USER.preferences_globales, voix: "onyx" as const, volume: 75 },
    };
    const fetchMock = mockFetchJson(updated, { ok: true, status: 200 });

    const result = await updatePreferences({ voix: "onyx", volume: 75 });

    expect(result).toEqual(updated);
    expect(fetchMock).toHaveBeenCalledWith(`${API_BASE_URL}/api/auth/me/preferences`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ voix: "onyx", volume: 75 }),
    });
  });

  it("lève detail si le serveur renvoie une erreur textuelle", async () => {
    mockFetchJson({ detail: "Paramètre vocal refusé." }, { ok: false, status: 400 });

    await expect(updatePreferences({ volume: 50 })).rejects.toThrow("Paramètre vocal refusé.");
  });

  it("lève le message par défaut si detail est un tableau 422", async () => {
    mockFetchJson({ detail: [{ msg: "Input should be a multiple of 5" }] }, { ok: false, status: 422 });

    await expect(updatePreferences({ volume: 53 })).rejects.toThrow(
      "Une erreur est survenue lors de la modification des paramètres."
    );
  });

  it("gère proprement une réponse d'erreur non-JSON (ex: 502 HTML) grâce au catch sur .json()", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 502,
      json: vi.fn().mockRejectedValue(new SyntaxError("Unexpected token <")),
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(updatePreferences({ vitesse: 1.25 })).rejects.toThrow(
      "Une erreur est survenue lors de la modification des paramètres."
    );
  });
});