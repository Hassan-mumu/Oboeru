"use client";

import { usePathname } from "next/navigation";

export default function Footer() {
  const pathname = usePathname();

  if (
    pathname.startsWith("/revision")
  ) {
    return null;
  }

  return (
    <footer className="border-t border-gray-200 bg-gray-100 py-4 text-center text-xs text-gray-600">
      © 2026 Alhassanesanee - Projet Oboeru (TFE EPHEC)
    </footer>
  );
}