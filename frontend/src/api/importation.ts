const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

export async function uploadExcelFile(file: File) {
  const formData = new FormData();
  
  formData.append("file", file);

  try{
    const response = await fetch(`${API_URL}/api/upload`,{
      method: "POST",
      body: formData,
    });

    const data = await response.json();

    if(!response.ok) {
      throw new Error(data.erreur || `Erreur lors de l'envoi : ${response.status} ${response.statusText}`);
    }
    if(data.erreur){
      throw new Error(data.erreur);
    }

    return data;
    
  }catch(error){
    console.error("Erreur réseau ou serveur :", error);
    throw error; 
  }
}