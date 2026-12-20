import { RegisterPayload, LoginPayload, UserResponse, UpdateProfilePayload, UpdatePreferencesPayload } from "@/src/types/auth";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export async function registerUser(payload: RegisterPayload): Promise<UserResponse> {

    const response = await fetch(`${API_BASE_URL}/api/auth/register`, {
        method: "POST",
        headers: {"Content-Type": "application/json"},
        credentials: "include",
        body: JSON.stringify(payload)
    });

    const data = await response.json();


    if (!response.ok) {
        let message = "Erreur lors de l'inscription"  
        if (typeof data.detail === "string") {
                message = data.detail;
        }
        throw new Error(message) 
    }

    return data ;
}

export async function loginUser(payload: LoginPayload): Promise<UserResponse> {

    const response = await fetch(`${API_BASE_URL}/api/auth/login`, {
        method: "POST",
        headers: {"Content-Type": "application/json"},
        credentials: "include",
        body: JSON.stringify(payload)

    })

    const data = await response.json();

    if (!response.ok){
        let message = "Erreur lors de la connexion";
        if (typeof data.detail === "string" ){message = data.detail;}
        throw new Error(message) ;
    }

    return data;
}

export async function getMe(): Promise<UserResponse | null> {
    
    const response = await fetch(`${API_BASE_URL}/api/auth/me`,{
        method: "GET",
        credentials: "include"
    })

    if (response.status === 401){ return null;}
    if (!response.ok){throw new Error("Impossible de récupérer la session.");}

    return await response.json();

}

export async function logoutUser(): Promise<void> {
    const response = await fetch(`${API_BASE_URL}/api/auth/logout`, {
        method: "POST",
        credentials: "include"
    })

    if (!response.ok){
        throw new Error("Erreur lors de la déconnexion.")
    }

}

export async function updateProfile(payload: UpdateProfilePayload): Promise<UserResponse> {

    const response = await fetch(`${API_BASE_URL}/api/auth/me`,{
        method: "PATCH",
        headers: {"Content-Type": "application/json"},
        credentials: "include",
        body: JSON.stringify(payload)
    })

    const data = await response.json()

    if (!response.ok) {
        let message = "Erreur lors de la mise à jour du profil.";

        if (typeof data.detail === "string"){
            message=data.detail;

        } else if (Array.isArray(data.detail) && data.detail[0]?.msg) { 
            message = data.detail[0].msg;
        } 
        throw new Error(message);
    }

    return data;

}

export async function updatePreferences(
  payload: UpdatePreferencesPayload
): Promise<UserResponse> {

  const response = await fetch(`${API_BASE_URL}/api/auth/me/preferences`,{
    method: "PATCH",
    headers: {"Content-Type": "application/json"},
    credentials: "include",
    body: JSON.stringify(payload)

  });

  const data = await response.json().catch(()=> null );

  if (!response.ok) {
    let message = "Une erreur est survenue lors de la modification des paramètres.";
    if (typeof data?.detail === "string") {message = data.detail;}
    throw new Error(message)
  }

  return data;
}