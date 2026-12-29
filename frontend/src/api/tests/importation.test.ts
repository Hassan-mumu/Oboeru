import { afterEach, describe, expect, it, vi } from "vitest";
import { uploadExcelFile } from "@/src/api/importation";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

function creerFichierTest(nom = "vocabulaire.xlsx"): File {
  return new File(["contenu-binaire"], nom, {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("api/importation — uploadExcelFile", () => {
  it("envoie le fichier dans un FormData sous la clé 'file' sans forcer Content-Type et retourne les données", async () => {
    const reponseAttendue = {
      colonnes: ["Japonais", "Français"],
      lignes: [{ Japonais: "猫", Français: "chat" }],
    };
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      statusText: "OK",
      json: vi.fn().mockResolvedValue(reponseAttendue),
    });
    vi.stubGlobal("fetch", fetchMock);

    const fichier = creerFichierTest();
    const result = await uploadExcelFile(fichier);

    expect(result).toEqual(reponseAttendue);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`${API_URL}/api/upload`);
    expect(init.method).toBe("POST");
    expect(init.headers).toBeUndefined();
    expect(init.body).toBeInstanceOf(FormData);
    expect((init.body as FormData).get("file")).toBe(fichier);
  });

  it("lève data.erreur quand le serveur répond avec un statut HTTP en échec", async () => {
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 400,
        statusText: "Bad Request",
        json: vi.fn().mockResolvedValue({ erreur: "Format de fichier non supporté." }),
      })
    );

    await expect(uploadExcelFile(creerFichierTest("invalide.pdf"))).rejects.toThrow(
      "Format de fichier non supporté."
    );
    expect(consoleSpy).toHaveBeenCalled();
  });

  it("utilise le message de repli avec code et statusText si une erreur HTTP ne contient pas data.erreur", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 500,
        statusText: "Internal Server Error",
        json: vi.fn().mockResolvedValue({}),
      })
    );

    await expect(uploadExcelFile(creerFichierTest())).rejects.toThrow(
      "Erreur lors de l'envoi : 500 Internal Server Error"
    );
  });

  it("lève une erreur logique même sur HTTP 200 OK si data.erreur est présent", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        statusText: "OK",
        json: vi.fn().mockResolvedValue({ erreur: "Le fichier Excel est vide." }),
      })
    );

    await expect(uploadExcelFile(creerFichierTest("vide.xlsx"))).rejects.toThrow(
      "Le fichier Excel est vide."
    );
  });

  it("propage et journalise une erreur réseau lorsque fetch échoue", async () => {
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("NetworkError")));

    await expect(uploadExcelFile(creerFichierTest())).rejects.toThrow("NetworkError");
    expect(consoleSpy).toHaveBeenCalled();
  });
});