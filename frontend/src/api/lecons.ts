import { LeconResume, FiltresLecons, LeconDetail } from "@/src/types/lecons";
import { SaveSessionPayload, SessionEnregistreeResponse } from "../types/player";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

export async function getMesLecons(filtres?: FiltresLecons) : Promise<LeconResume[]> {
    
    const params = new URLSearchParams();
    const search = filtres?.search?.trim(); 
    if (search){
        params.set("search", search);
    }

    if (filtres?.format_export) {
        params.set("format_export", filtres.format_export);
    }

    if (filtres?.sort) {
        params.set("sort", filtres.sort)
    }

    if (filtres?.tag_id){
        params.set("tag_id", filtres.tag_id)
    }

    const queryString = params.toString()
    const url = queryString ? `${API_BASE_URL}/api/lecons/?${queryString}` : `${API_BASE_URL}/api/lecons/`

    const response = await fetch(url, {
        method: "GET",
        credentials: "include"
    });

    const data = await response.json().catch( () => null);

    if (response.status === 401){
        throw new Error("Session expirée, veuillez vous reconnecter.");

    }
    if (!response.ok){
        let message = "Impossible de charger vos médias.";
        if (typeof data?.detail === "string"){message = data.detail;}
        throw new Error(message);
    }

    return data
}

export async function getLeconDetail(leconId: string) : Promise<LeconDetail>{
    const response = await fetch(`${API_BASE_URL}/api/lecons/${leconId}`,{
        method: "GET",
        credentials: "include"
    })

    const data = await response.json().catch( () => null);

    if (response.status === 401){
        throw new Error("Session expirée, veuillez vous reconnecter.");

    }
    if (!response.ok){
        let message = "Impossible de charger cette leçon.";
        if (typeof data?.detail === "string"){message = data.detail;}
        throw new Error(message);
    }
    return data
}

export function getMotAudioUrl(leconId: string, motId: string, typeAudio: "source" | "traduction") : string {
    const url = `${API_BASE_URL}/api/lecons/${leconId}/mots/${motId}/audio/${typeAudio}`;
    return url;
}

export async function saveLessonSession(leconId: string, payload: SaveSessionPayload): Promise<SessionEnregistreeResponse> {
    const response = await fetch(`${API_BASE_URL}/api/lecons/${leconId}/sessions`, {
        method: "POST",
        credentials: "include",
        keepalive: true,
        headers: {"Content-Type" : "application/json"},
        body: JSON.stringify(payload)
    })

    const data = await response.json().catch( () => null);

    if (response.status === 401){
        throw new Error("Session expirée, veuillez vous reconnecter.");
    }

    if (!response.ok){
        let message = "Impossible de sauvegarder votre progression.";
        if (typeof data?.detail === "string"){message = data.detail;}
        throw new Error(message);
    }

    return data
}