import { afterEach, describe, expect, it, vi } from "vitest";
import {
  assignerTagsLecon,
  creerTag,
  getMesTags,
  supprimerTag,
} from "@/src/api/tags";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

const MOCK_TAG = {
  tag_id: "tag-1",
  nom: "JLPT N5",
  couleur: "#2a5b45",
};

function mockFetchResponse(
  body: unknown,
  options: { ok: boolean; status: number }
) {
  const fetchMock = vi.fn().mockResolvedValue({
    ok: options.ok,
    status: options.status,
    json: vi.fn().mockResolvedValue(body),
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("api/tags", () => {
  it("getMesTags appelle GET /api/tags/ avec credentials include", async () => {
    const fetchMock = mockFetchResponse([MOCK_TAG], { ok: true, status: 200 });

    const resultat = await getMesTags();

    expect(resultat).toEqual([MOCK_TAG]);
    expect(fetchMock).toHaveBeenCalledWith(`${API_BASE_URL}/api/tags/`, {
      method: "GET",
      credentials: "include",
    });
  });

  it("creerTag envoie POST /api/tags/ et renvoie le tag créé", async () => {
    const fetchMock = mockFetchResponse(MOCK_TAG, { ok: true, status: 201 });

    const resultat = await creerTag({ nom: "JLPT N5", couleur: "#2a5b45" });

    expect(resultat).toEqual(MOCK_TAG);
    expect(fetchMock).toHaveBeenCalledWith(`${API_BASE_URL}/api/tags/`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nom: "JLPT N5", couleur: "#2a5b45" }),
    });
  });

  it("creerTag remonte le message detail du backend en cas de doublon 409", async () => {
    mockFetchResponse(
      { detail: "Un tag portant ce nom existe déjà." },
      { ok: false, status: 409 }
    );

    await expect(creerTag({ nom: "JLPT N5" })).rejects.toThrow(
      "Un tag portant ce nom existe déjà."
    );
  });

  it("supprimerTag gère proprement la réponse vide 204 No Content", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 204,
      json: vi.fn().mockRejectedValue(new SyntaxError("Unexpected end of JSON")),
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(supprimerTag("tag-1")).resolves.toBeUndefined();
    expect(fetchMock).toHaveBeenCalledWith(`${API_BASE_URL}/api/tags/tag-1`, {
      method: "DELETE",
      credentials: "include",
    });
  });

  it("assignerTagsLecon envoie PUT /api/lecons/{id}/tags avec tags_id", async () => {
    const fetchMock = mockFetchResponse([MOCK_TAG], { ok: true, status: 200 });

    const resultat = await assignerTagsLecon("lecon-1", ["tag-1"]);

    expect(resultat).toEqual([MOCK_TAG]);
    expect(fetchMock).toHaveBeenCalledWith(
      `${API_BASE_URL}/api/lecons/lecon-1/tags`,
      {
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tags_id: ["tag-1"] }),
      }
    );
  });
});