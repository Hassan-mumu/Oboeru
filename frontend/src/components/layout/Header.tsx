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
import { getUserDisplayName } from "@/src/utils/user";

const NAV_ITEMS = [
  { label: "Nouveau Projet", href: "/", icon: PlusCircle },
  { label: "Mes Médias", href: "/mes-medias", icon: ImageIcon },
  { label: "Statistiques Sommeil", href: "/statistiques", icon: Moon },
];

const getHeaderTabClass = (isActive: boolean) =>
  `flex h-full items-center gap-2 px-4 text-sm font-medium transition-colors duration-200 cursor-pointer ${
    isActive
      ? "bg-white/15 text-white border-b-2 border-white/80"
      : "text-white/80 hover:bg-white/10 hover:text-white"
  }`;

const ICON_BUTTON_CLASS =
  "flex h-9 w-9 items-center justify-center rounded-full text-white/85 transition-colors duration-200 hover:bg-white/15 hover:text-white cursor-pointer";

export default function Header() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isLoading, logout } = useAuth();

  if (pathname === "/login" || pathname === "/register") {
    return null;
  }

  const isProfileActive = pathname.startsWith("/profil");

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
        {/* Zone gauche : Logo + Navigation */}
        <div className="flex h-full items-center gap-2 sm:gap-6">
          <Link
            href="/"
            className="flex items-center transition-opacity duration-200 hover:opacity-90"
          >
            <Image
              width={80}
              height={80}
              src="/logo.png"
              alt="Oboeru"
              priority
              className="h-14 w-auto object-contain"
            />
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
                  className={getHeaderTabClass(isActive)}
                >
                  <Icon className="h-4 w-4" />
                  <span>{label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Zone droite : Profil / Connexion */}
        <div className="flex h-full items-center gap-1">
          {isLoading ? (
            <span className="px-3 text-sm text-white/70">...</span>
          ) : user ? (
            <>
              <Link
                href="/profil"
                title="Accéder à mon profil"
                className={getHeaderTabClass(isProfileActive)}
              >
                <span className="hidden max-w-40 truncate sm:inline">
                  {getUserDisplayName(user)}
                </span>
                <User className="h-4 w-4 shrink-0" />
              </Link>

              <div className="ml-1 flex items-center gap-1">
                <button
                  type="button"
                  title="Paramètres"
                  aria-label="Paramètres"
                  className={ICON_BUTTON_CLASS}
                >
                  <Settings className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  aria-label="Se déconnecter"
                  onClick={handleLogout}
                  title="Se déconnecter"
                  className={ICON_BUTTON_CLASS}
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </div>
            </>
          ) : (
            <>
              <Link href="/login" className={getHeaderTabClass(false)}>
                Se connecter
              </Link>
              <Link
                href="/register"
                className="ml-2 rounded-lg bg-white px-4 py-2 text-sm font-semibold text-[#2A5B45] transition-all duration-200 hover:bg-gray-100 active:scale-[0.98]"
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