"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { BookOpen, ScanLine } from "lucide-react";
import { uploadExcelFile } from "@/src/api/importation";
import DropzoneArea from "@/src/features/importation/components/DropzoneArea";
import Card from "@/src/components/ui/Card";
import Button from "@/src/components/ui/Button";
import AlertMessage from "@/src/components/ui/AlertMessage";
import PageLoader from "@/src/components/ui/PageLoader";

export default function Home() {
  const router = useRouter();
  const [isUploading, setIsUploading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleFileUpload = async (file: File) => {
    setIsUploading(true);
    setErrorMessage(null);

    try {
      const reponseBackend = await uploadExcelFile(file);

      sessionStorage.setItem("oboeru_data", JSON.stringify(reponseBackend));
      router.push("/configuration");
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "Erreur lors de l'envoi du fichier."
      );
      setIsUploading(false);
    }
  };

  return (
    <main className="mx-auto flex max-w-4xl items-start justify-center px-4 py-12 sm:px-6">
      <Card className="w-full max-w-3xl p-6 sm:p-8">
        {errorMessage && !isUploading && (
          <AlertMessage
            variant="error"
            message={errorMessage}
            className="mb-6"
          />
        )}

        {isUploading ? (
          <PageLoader message="Analyse et préparation de votre projet..." />
        ) : (
          <>
            <DropzoneArea
              onFileUpload={handleFileUpload}
              onError={setErrorMessage}
            />

            <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => {}}
                className="w-full"
              >
                <BookOpen className="h-4 w-4 text-[#2A5B45]" />
                <span>Importer depuis Anki</span>
              </Button>

              <Button
                type="button"
                variant="outline"
                onClick={() => {}}
                className="w-full"
              >
                <ScanLine className="h-4 w-4 text-[#2A5B45]" />
                <span>Scanner un document (OCR)</span>
              </Button>
            </div>
          </>
        )}
      </Card>
    </main>
  );
}