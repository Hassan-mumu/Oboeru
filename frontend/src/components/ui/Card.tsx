import React from "react";
import { CardProps } from "@/src/types/utils";

export default function Card({
  title,
  subtitle,
  children,
  className = "",
}: CardProps) {
  return (
    <section
      className={`rounded-2xl border border-gray-200 bg-white p-6 text-gray-900 shadow-sm ${className}`}
    >
      {(title || subtitle) && (
        <header className="mb-6">
          {title && <h2 className="text-lg font-bold text-gray-900">{title}</h2>}
          {subtitle && <p className="mt-1 text-sm text-gray-500">{subtitle}</p>}
        </header>
      )}
      {children}
    </section>
  );
}