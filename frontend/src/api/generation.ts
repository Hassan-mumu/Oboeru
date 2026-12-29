import {GenerationPayload} from "@/src/types/generation"

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

export async function startGeneration(payload: GenerationPayload): Promise<{ task_id: string }> {

    const response = await fetch(`${API_BASE_URL}/api/generer-lecon`,{
        method: "POST",
        headers: {"Content-Type": "application/json"},
        credentials: "include",
        body: JSON.stringify(payload)

    })

    if (!response.ok){
        throw new Error("Impossible de démarrer la génération") 
    }

    const data = await response.json();    

    return data;
}

export function getProgressionUrl(taskId: string): string {
    return `${API_BASE_URL}/api/progression/${taskId}`
}

export function getDownloadUrl(taskId: string): string {
    return `${API_BASE_URL}/api/telecharger/${taskId}`
}

export function getPreviewAudioUrl(voix: string, partie: "source" | "traduction"): string {
  // TODO : construire et retourner `${API_BASE_URL}/test-tts/?voix=...&partie=...`
  // (indice : tu peux utiliser URLSearchParams comme dans getMesLecons)

  const url  = `${API_BASE_URL}/api/test-tts/?voix=${voix}&partie=${partie}`
  return url
}