import { Loader2 } from "lucide-react";
import {PageLoaderProps} from "@/src/types/utils"

export default function PageLoader({
  message = "Chargement...",
  fullScreen = false,
}: PageLoaderProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`flex flex-col items-center justify-center gap-3 px-4 ${
        fullScreen ? "min-h-[70vh]" : "min-h-[40vh]"
      }`}
    >
      <Loader2 className="h-8 w-8 animate-spin text-[#2A5B45]" />
      {message && <p className="text-sm font-medium text-gray-500">{message}</p>}
    </div>
  );
}