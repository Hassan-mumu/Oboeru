import {Tag, TagAssignationPayload, CreateTagPayload } from "@/src/types/tags";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export async function getMesTags() : Promise<Tag[]> {

    const response = await fetch(`${API_BASE_URL}/api/tags/`, {
    
        method: "GET",
        credentials: "include"
    });

    const data = await response.json().catch(() => null);

    if (response.status === 401) {
         throw new Error("Session expirée, veuillez vous reconnecter.");
        }
    
    if (!response.ok){
        throw new Error("Impossible de récupérer les tags.");
    }

    return data;
}

export async function creerTag(payload: CreateTagPayload) : Promise<Tag> {

    const response = await fetch(`${API_BASE_URL}/api/tags/`, {

        method: "POST",
        credentials: "include",
        headers: {"Content-Type" : "application/json"},
        body: JSON.stringify(payload)

    });

    const data = await response.json().catch(() => null);

    if (response.status === 401) {
         throw new Error("Session expirée, veuillez vous reconnecter.");
    }

    if (!response.ok){

        let message = "Erreur survenue lors de la création du tag.";
        if (typeof data?.detail === "string") {message = data.detail}
        throw new Error(message);
    }

    return data;
}

export async function supprimerTag(tagId: string) : Promise<void> {
    
    const response = await fetch(`${API_BASE_URL}/api/tags/${tagId}`, {
   
        method: "DELETE",
        credentials: "include"

    });

    if (response.status == 204){
        return;
    }

    const data = await response.json().catch(()=> null)

    if (response.status == 401){
        throw new Error("Session expiré, veuillé vous reconnecter.")
    }

    if (!response.ok){
        let message = "Erreur survenue lors de la suppression du tag.";
        if (typeof data?.detail === "string") {message = data.detail}
        throw new Error(message);
    }

}

export async function assignerTagsLecon(leconId: string, tagsId: string[]) : Promise<Tag[]> {

    const payload : TagAssignationPayload = {tags_id: tagsId}
    
    const response = await fetch(`${API_BASE_URL}/api/lecons/${leconId}/tags`, {

        method: "PUT",
        credentials: "include",
        headers: {"Content-Type" : "application/json"},
        body: JSON.stringify(payload)

    });

    const data = await response.json().catch(() => null);

    if (response.status === 401) {
         throw new Error("Session expirée, veuillez vous reconnecter.");
    }

    if (!response.ok){
        let message = "Erreur survenue lors de l'assignation des tags à votre leçon.";
        if (typeof data?.detail === "string") {message = data.detail}
        throw new Error(message);
    }

    return data;    

}