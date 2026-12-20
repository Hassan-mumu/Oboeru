"use client";

import React, { useCallback } from "react";
import { useDropzone, FileRejection } from "react-dropzone";
import { CloudUpload } from "lucide-react";
import AlertMessage from "@/src/components/ui/AlertMessage";

interface DropzoneAreaProps {
  onFileUpload: (file: File) => void;
  onError?: (errorMessage: string) => void;
}

export default function DropzoneArea({
  onFileUpload,
  onError,
}: DropzoneAreaProps) {
  const onDrop = useCallback(
    (acceptedFiles: File[]) => {
      if (acceptedFiles.length > 0) {
        onFileUpload(acceptedFiles[0]);
      }
    },
    [onFileUpload]
  );

  const onDropRejected = useCallback(
    (fileRejections: FileRejection[]) => {
      if (onError && fileRejections.length > 0) {
        const erreur = fileRejections[0].errors[0];

        if (erreur.code === "file-too-large") {
          onError(
            "Le fichier est trop volumineux. La taille maximale acceptée est de 5 Mo."
          );
        } else if (erreur.code === "file-invalid-type") {
          onError(
            "Format non supporté. Veuillez importer un fichier Excel (.xls, .xlsx) ou CSV/Texte."
          );
        } else {
          onError("Le fichier a été rejeté.");
        }
      }
    },
    [onError]
  );

  const { getRootProps, getInputProps, isDragActive, isDragReject } =
    useDropzone({
      onDrop,
      onDropRejected,
      accept: {
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": [
          ".xlsx",
        ],
        "application/vnd.ms-excel": [".xls"],
        "text/csv": [".csv"],
        "text/plain": [".txt"],
      },
      maxFiles: 1,
      maxSize: 5 * 1024 * 1024,
    });

  const dropzoneStateClass = isDragReject
    ? "border-red-500 bg-red-50"
    : isDragActive
      ? "border-[#2A5B45] bg-[#2A5B45]/5 scale-[1.01]"
      : "border-gray-300 bg-gray-50/50 hover:border-[#2A5B45] hover:bg-[#2A5B45]/5";

  return (
    <div
      {...getRootProps()}
      className={`flex h-80 w-full cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed p-6 transition-all duration-200 ${dropzoneStateClass}`}
    >
      <input {...getInputProps()} />

      <CloudUpload
        className={`mb-4 h-20 w-20 transition-colors duration-200 ${
          isDragReject
            ? "text-red-500"
            : isDragActive
              ? "text-[#2A5B45]"
              : "text-[#2A5B45]/80"
        }`}
        strokeWidth={1.5}
      />

      <h3 className="mb-2 text-center text-xl font-bold text-gray-900">
        Glissez-déposez votre fichier Excel, CSV ou Texte ici
      </h3>

      <p className="text-center text-sm text-gray-500">
        Ou cliquez pour sélectionner (Excel, CSV, Texte — max. 5 Mo)
      </p>

      {isDragReject && (
        <AlertMessage
          variant="error"
          message="Format non supporté ou fichier trop lourd."
          className="mt-4"
        />
      )}
    </div>
  );
}