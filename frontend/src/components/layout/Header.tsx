"use client";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Image as ImageIcon,
  LogOut,
  Moon,
  PlusCircle,
  Settings,
  User,
} from "lucide-react";
import { useAuth } from "@/src/features/auth/context/AuthContext";

const NAV_ITEMS = [
  { label: "Nouveau Projet", href: "/", icon: PlusCircle },
  { label: "Mes Médias", href: "/mes-medias", icon: ImageIcon },
  { label: "Statistiques Sommeil", href: "/statistiques", icon: Moon },
];

export default function Header() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isLoading, logout } = useAuth();

  if (pathname === "/login" || pathname === "/register") {
    return null;
  }

  async function handleLogout() {
    try {
      await logout();
      router.replace("/");
      router.refresh();
    } catch (err) {
      console.error("Erreur lors de la déconnexion :", err);
    }
  }

  return (
    <header className="sticky top-0 z-40 h-16 w-full bg-[#2A5B45] text-white shadow-sm">
      <div className="mx-auto flex h-full max-w-7xl items-center justify-between px-4 sm:px-6">
        <div className="flex h-full items-center gap-2 sm:gap-6">

          <Link href="/">
            <Image width={80} height={80} src="/logo.png" alt="Oboeru" priority className="h-14 w-auto object-contain" />
          </Link>

          <nav className="hidden h-full items-center md:flex">
            {NAV_ITEMS.map(({ label, href, icon: Icon }) => {
              const isActive =
                href === "/"
                  ? pathname === "/" || pathname.startsWith("/configuration")
                  : pathname.startsWith(href);

              return (
                <Link
                  key={href}
                  href={href}
                  className={`flex h-full items-center gap-2 px-4 text-sm font-medium transition ${
                    isActive
                      ? "bg-white/15 text-white border-b-2 border-white/80"
                      : "text-white/80 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Zone droite : Profil / Connexion */}
        <div className="flex items-center gap-1">
          {isLoading ? (
            <span className="text-sm text-white/70">...</span>
          ) : user ? (
            <>
              <Link href="/profil">
                <div className="flex items-center gap-1 px-3 py-1.5 text-sm font-medium text-white">
                  <span className="hidden sm:inline">
                    {user.nom_complet || user.email}
                  </span>
                  <div className="flex h-9 w-9 items-center justify-center rounded-full text-white/85 transition hover:bg-white/15 hover:text-white cursor-pointer">
                    <User className=" h-4 w-4" />
                  </div>
                </div>
              </Link>

              <button
                type="button"
                title="Paramètres"
                aria-label="Paramètres"
                className="flex h-9 w-9 items-center justify-center rounded-full text-white/85 transition hover:bg-white/15 hover:text-white cursor-pointer"
              >
                <Settings className="h-4 w-4" />
              </button>

              <button
                type="button"
                aria-label="Se déconnecter"
                onClick={handleLogout}
                title="Se déconnecter"
                className="flex h-9 w-9 items-center justify-center rounded-full text-white/85 transition hover:bg-white/15 hover:text-white cursor-pointer"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="rounded-lg px-3 py-1.5 text-sm font-medium text-white/90 transition hover:bg-white/15 hover:text-white"
              >
                Se connecter
              </Link>
              <Link
                href="/register"
                className="rounded-lg bg-white px-4 py-1.5 text-sm font-semibold text-[#2A5B45] transition hover:bg-gray-100"
              >
                S&apos;inscrire
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}