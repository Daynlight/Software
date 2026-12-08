"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Admin,
  AdminApiError,
  fetchCurrentAdmin,
  logoutAdmin,
} from "../lib/admin-client";

const links = [
  { href: "/admin", label: "Panel" },
    { href: "/admin/uzytkownicy", label: "Użytkownicy" },
  { href: "/admin/administratorzy", label: "Administratorzy" },
  { href: "/admin/haslo", label: "Zmiana hasła" },
    { href: "/admin/rok-akademicki", label: "Rok akademicki" },
];

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [admin, setAdmin] = useState<Admin | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;

    fetchCurrentAdmin()
      .then((loaded) => {
        if (active) setAdmin(loaded);
      })
      .catch((cause) => {
        if (!active) return;
        if (cause instanceof AdminApiError && cause.status === 401) {
          router.replace("/admin/login");
        } else {
          setFailed(true);
        }
      });

    return () => {
      active = false;
    };
  }, [router]);

  function handleLogout() {
    logoutAdmin();
    router.push("/admin/login");
  }

  if (failed) {
    return (
      <p role="alert" className="p-6 text-danger">
        Nie udało się połączyć z serwerem. Odśwież stronę.
      </p>
    );
  }

  if (!admin) {
    return <p className="p-6 text-muted">Sprawdzanie sesji…</p>;
  }

  return (
    <div className="flex flex-1 flex-col">
      <header className="flex flex-wrap items-center gap-6 border-b border-border bg-surface px-6 py-4">
        <span className="font-semibold">PRI 2.0 · Administracja</span>

        <nav aria-label="Menu administratora" className="flex flex-wrap gap-4">
          {links.map((link) => (
            <Link key={link.href} href={link.href} className="hover:underline">
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-4">
          <span className="text-sm text-muted">{admin.email}</span>
          <button
            type="button"
            onClick={handleLogout}
            className="cursor-pointer rounded-[2px] border border-border px-4 py-2 text-sm"
          >
            Wyloguj
          </button>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1048px] flex-1 p-6">
        {children}
      </main>
    </div>
  );
}