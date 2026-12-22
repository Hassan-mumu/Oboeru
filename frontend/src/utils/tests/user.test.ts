import { describe, expect, it } from "vitest";
import { getUserDisplayName } from "@/src/utils/user";
import { UserResponse } from "@/src/types/auth";

function creerUtilisateur(overrides: Partial<UserResponse> = {}): UserResponse {
  return {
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
    ...overrides,
  };
}

describe("getUserDisplayName", () => {
  it("retourne le nom complet lorsqu'il est renseigné", () => {
    const user = creerUtilisateur({ nom_complet: "Alice Dupont" });
    expect(getUserDisplayName(user)).toBe("Alice Dupont");
  });

  it("supprime les espaces superflus autour du nom complet", () => {
    const user = creerUtilisateur({ nom_complet: "   Alice Dupont   " });
    expect(getUserDisplayName(user)).toBe("Alice Dupont");
  });

  it("retombe sur l'adresse e-mail si nom_complet est null", () => {
    const user = creerUtilisateur({ nom_complet: null });
    expect(getUserDisplayName(user)).toBe("alice@oboeru.be");
  });

  it("retombe sur l'adresse e-mail si nom_complet est une chaîne vide", () => {
    const user = creerUtilisateur({ nom_complet: "" });
    expect(getUserDisplayName(user)).toBe("alice@oboeru.be");
  });

  it("retombe sur l'adresse e-mail si nom_complet ne contient que des espaces ou tabulations", () => {
    const user = creerUtilisateur({ nom_complet: "   \t\n  " });
    expect(getUserDisplayName(user)).toBe("alice@oboeru.be");
  });

  it("retombe sur l'adresse e-mail si nom_complet est undefined à l'exécution", () => {
    const user = creerUtilisateur({ nom_complet: undefined as unknown as null });
    expect(getUserDisplayName(user)).toBe("alice@oboeru.be");
  });
});