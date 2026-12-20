import { UserResponse } from "@/src/types/auth";

/**
 * Retourne le nom à afficher pour un utilisateur connecté.
 * Centralise la règle de secours lorsque `nom_complet` est vide ou null.
 */
export function getUserDisplayName(user: UserResponse): string {
  return user.nom_complet?.trim() || user.email;
}