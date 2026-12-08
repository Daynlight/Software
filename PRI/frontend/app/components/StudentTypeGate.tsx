"use client";

import { ReactNode, useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { fetchCurrentUser, UsosUser } from "../lib/session-client";

const studentTypePath = "/student-type";

export default function StudentTypeGate({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [loadedSession, setLoadedSession] = useState<{
    pathname: string;
    user: UsosUser | null;
  } | null>(null);

  useEffect(() => {
    let active = true;

    void fetchCurrentUser().then((currentUser) => {
      if (!active) {
        return;
      }

      setLoadedSession({ pathname, user: currentUser });
      if (!currentUser) {
        router.replace("/login");
      }
    });

    return () => {
      active = false;
    };
  }, [pathname, router]);

  const sessionIsLoaded = loadedSession?.pathname === pathname;
  const user = sessionIsLoaded ? (loadedSession?.user ?? null) : null;
  const needsStudentType = user?.role === "STUDENT" && !user.studentType;
  const isStudentTypePage = pathname === studentTypePath;

  useEffect(() => {
    if (!sessionIsLoaded || !user) {
      return;
    }

    if (needsStudentType && !isStudentTypePage) {
      router.replace(studentTypePath);
    } else if (!needsStudentType && isStudentTypePage) {
      router.replace("/dashboard");
    }
  }, [
    isStudentTypePage,
    needsStudentType,
    pathname,
    router,
    sessionIsLoaded,
    user,
  ]);

  if (
    !sessionIsLoaded ||
    !user ||
    (needsStudentType && !isStudentTypePage) ||
    (!needsStudentType && isStudentTypePage)
  ) {
    return <p className="p-6 text-muted">Sprawdzanie sesji…</p>;
  }

  return children;
}
