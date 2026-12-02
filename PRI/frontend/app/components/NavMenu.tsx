"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { isPromotor } from "../lib/roles";
import { fetchCurrentUser } from "../lib/session-client";

const profileHref = "/dashboard/profile";

const studentLinks = [
  { href: "/dashboard", label: "Pulpit" },
  { href: "/moja-grupa", label: "Moja grupa" },
  { href: "/gielda", label: "Giełda" },
  { href: "/zgloszenia", label: "Zgłoszenia" },
  { href: "/projekt", label: "Projekt" },
  { href: profileHref, label: "Profil" },
];

const promotorLinks = [
  { href: "/dashboard", label: "Pulpit" },
  { href: "/zgloszenia", label: "Zgłoszenia" },
  { href: "/moja-grupa", label: "Prowadzone projekty" },
  { href: profileHref, label: "Profil" },
];

export default function NavMenu() {
  const pathname = usePathname();
  const [links, setLinks] = useState<typeof studentLinks>([]);

  useEffect(() => {
    let active = true;

    void fetchCurrentUser().then((user) => {
      if (active) {
        setLinks(isPromotor(user?.role) ? promotorLinks : studentLinks);
      }
    });

    return () => {
      active = false;
    };
  }, []);

  return (
    <nav aria-label="Menu główne">
      <ul className="flex min-h-[55px] flex-wrap gap-2">
        {links.map((link) => {
          const active =
            pathname === link.href || pathname.startsWith(`${link.href}/`);

          return (
            <li key={link.href}>
              <Link
                href={link.href}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-[55px] min-w-[120px] items-center justify-center px-[14px] py-3 text-[15px] leading-5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:min-w-[155px] ${
                  active
                    ? "bg-primary font-semibold text-primary-foreground"
                    : link.href === profileHref
                      ? "border-2 border-primary font-semibold text-primary hover:bg-primary/10"
                      : "font-medium hover:bg-black/5"
                }`}
              >
                {link.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}