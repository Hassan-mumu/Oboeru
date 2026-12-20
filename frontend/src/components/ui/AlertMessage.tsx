import { AlertCircle, CheckCircle2, Info } from "lucide-react";
import {AlertMessageProps, AlertVariant} from "@/src/types/utils"

const VARIANT_STYLES: Record<
  AlertVariant,
  { container: string; Icon: typeof AlertCircle }
> = {
  error: {
    container: "border-red-200 bg-red-50 text-red-700",
    Icon: AlertCircle,
  },
  success: {
    container: "border-green-200 bg-green-50 text-green-800",
    Icon: CheckCircle2,
  },
  info: {
    container: "border-blue-200 bg-blue-50 text-blue-800",
    Icon: Info,
  },
};

export default function AlertMessage({
  variant,
  message,
  className = "",
}: AlertMessageProps) {
  const { container, Icon } = VARIANT_STYLES[variant];

  return (
    <div
      role={variant === "error" ? "alert" : "status"}
      className={`flex items-start gap-2.5 rounded-lg border px-4 py-3 text-sm ${container} ${className}`}
    >
      <Icon className="mt-0.5 h-4 w-4 shrink-0" />
      <span>{message}</span>
    </div>
  );
}