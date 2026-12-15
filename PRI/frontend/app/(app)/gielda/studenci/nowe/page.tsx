"use client";

import Link from "next/link";
import StudentAdForm from "../../../../components/groups/StudentAdForm";
import { canUseGroups } from "../../../../lib/roles";
import { useMyGroup } from "../../../../lib/use-my-group";
import { useProfile } from "../../../../lib/use-profile";
import { useSessionUser } from "../../../../lib/use-session-user";

function Message({ children }: { children: React.ReactNode }) {
  return (
    <div className="max-w-[65ch]">
      <h1 className="font-serif text-[42px] leading-tight">
        Ogłoszenie studenta
      </h1>
      <p className="mt-4 border-l-2 border-danger pl-4 text-sm leading-6 text-danger">
        {children}
      </p>
      <Link
        href="/gielda/studenci"
        className="mt-6 inline-block text-sm font-semibold text-primary underline underline-offset-4"
      >
        Wróć do ogłoszeń
      </Link>
    </div>
  );
}

export default function NewStudentAdPage() {
  const user = useSessionUser();
  const { profile, failed } = useProfile(Boolean(user));
  const { group, status } = useMyGroup(
    user && canUseGroups(user.role) ? user.id : null,
  );

  if (!user) {
    return (
      <p role="status" className="text-muted">
        Sprawdzanie sesji…
      </p>
    );
  }

  if (!canUseGroups(user.role)) {
    return (
      <Message>
        Ogłoszenia mogą publikować tylko studenci. Ta sesja nie ma uprawnień
        studenta.
      </Message>
    );
  }

  if (status === "idle" || status === "loading") {
    return (
      <p role="status" className="text-muted">
        Sprawdzanie Twojej grupy…
      </p>
    );
  }

  if (group) {
    return (
      <Message>
        Masz już grupę, więc nie możesz szukać nowej. Ogłoszenia są dla
        studentów bez grupy.
      </Message>
    );
  }

  if (!profile && !failed) {
    return (
      <p role="status" className="text-muted">
        Pobieranie profilu…
      </p>
    );
  }

  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,320px)_minmax(0,640px)] lg:gap-20">
      <header>
        <p className="font-serif text-xl italic leading-6 text-muted">
          Nowe ogłoszenie
        </p>
        <h1 className="mt-3 font-serif text-[42px] leading-[1.03] tracking-[-0.01em]">
          Napisz, kogo szukasz i co potrafisz.
        </h1>
        <p className="mt-5 text-base leading-7 text-muted">
          Liderzy grup zobaczą Twoje ogłoszenie i będą mogli zaprosić Cię do
          zespołu. Możesz mieć jedno ogłoszenie, nowe zastępuje poprzednie.
        </p>
        <p className="mt-5 border border-border bg-surface p-3 text-sm">
          Dane przykładowe: ogłoszenie zapisuje się tylko w przeglądarce do
          odświeżenia strony.
        </p>
      </header>

      <section
        aria-labelledby="student-ad-form-title"
        className="border-t border-foreground pt-6"
      >
        <h2 id="student-ad-form-title" className="mb-6 font-serif text-2xl">
          Treść ogłoszenia
        </h2>
        <StudentAdForm
          author={{
            id: user.id,
            firstName: user.firstName,
            lastName: user.lastName,
          }}
          initial={{
            about: profile?.about ?? "",
            skills: profile?.skills ?? "",
          }}
        />
      </section>
    </div>
  );
}