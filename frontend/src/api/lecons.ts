import { LeconResume } from "@/src/types/lecons";


const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export async function getMesLecons() : Promise<LeconResume[]> {
    
    const response = await fetch(`${API_BASE_URL}/api/lecons/`, {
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