"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import UserPhoto from "./UserPhoto";
import { useState } from "react";
import { saveProfile } from "../lib/profile-client";
import { StudentType } from "../lib/session-client";

export type ProfileFormUser = {
  firstName: string;
  lastName: string;
  indexNumber: string;
  email: string | null;
  photoUrl: string | null;
  studentType?: StudentType | null;
  about: string;
  skills: string;
};

const fieldClass =
  "w-full min-h-20 rounded-lg border border-field bg-white px-4 py-3 font-inter text-base leading-[1.4] text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";

export default function ProfileForm({ user }: { user: ProfileFormUser }) {
  const router = useRouter();
  const [about, setAbout] = useState(user.about);
  const [skills, setSkills] = useState(user.skills);
  const [status, setStatus] = useState<"idle" | "saving" | "error">("idle");

  const readOnly = [
    { label: "Imię", value: user.firstName },
    { label: "Nazwisko", value: user.lastName },
    { label: "Numer albumu", value: user.indexNumber },
    { label: "E-mail", value: user.email ?? "Brak danych" },
    ...(user.studentType
      ? [
          {
            label: "Tryb studiów",
            value:
              user.studentType === "DZIENNY"
                ? "Student dzienny"
                : "Student zaoczny",
          },
        ]
      : []),
  ];

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus("saving");

    try {
      await saveProfile({ about, skills });
      router.push("/dashboard");
    } catch {
      setStatus("error");
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-6">
      <div className="grid gap-8 lg:grid-cols-[320px_128px_minmax(0,435px)] lg:gap-x-[60px]">
        <dl className="flex flex-col gap-2">
          {readOnly.map((f) => (
            <div key={f.label}>
              <dt className="text-sm leading-6 text-muted">{f.label}</dt>
              <dd className="font-medium leading-6">{f.value}</dd>
            </div>
          ))}
        </dl>

        <UserPhoto
          url={user.photoUrl}
          className="order-first h-40 w-32 object-cover lg:order-none"
        />

        <div className="flex flex-col gap-4">
          <div>
            <label
              htmlFor="about"
              className="mb-1 block text-sm leading-6 text-muted"
            >
              O mnie
            </label>
            <textarea
              id="about"
              name="about"
              rows={3}
              value={about}
              maxLength={1000}
              onChange={(e) => {
                setAbout(e.target.value);
                setStatus("idle");
              }}
              className={fieldClass}
            />
          </div>

          <div>
            <label
              htmlFor="skills"
              className="mb-1 block text-sm leading-6 text-muted"
            >
              Umiejętności
            </label>
            <textarea
              id="skills"
              name="skills"
              rows={3}
              value={skills}
              maxLength={300}
              aria-describedby="skills-hint"
              onChange={(e) => {
                setSkills(e.target.value);
                setStatus("idle");
              }}
              className={fieldClass}
            />
            <p id="skills-hint" className="mt-1 text-sm text-muted">
              Wpisz umiejętności i technologie po przecinku.
            </p>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-end gap-4">
        {status === "error" && (
          <p role="alert" className="mr-auto text-sm text-danger">
            Nie udało się zapisać profilu. Spróbuj ponownie.
          </p>
        )}
        <Link href="/dashboard" className="text-[15px] underline">
          Anuluj
        </Link>
        <button
          type="submit"
          disabled={status === "saving"}
          className="rounded-[2px] bg-primary px-6 py-[13px] text-[15px] font-semibold leading-5 text-primary-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          {status === "saving" ? "Zapisywanie…" : "Zapisz profil"}
        </button>
      </div>
    </form>
  );
}
