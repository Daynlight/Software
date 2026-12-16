"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import {
  publishStudentAd,
} from "../../lib/student-ads-client";

const field =
  "w-full rounded-[2px] border border-field bg-white px-3 py-2 text-sm leading-5 text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";
const label = "mb-1 block text-sm font-semibold leading-5";
const hint = "mt-1 text-xs leading-4 text-muted";

export default function StudentAdForm({
  initial,
}: {
  initial: { about: string; skills: string };
}) {
  const router = useRouter();
  const [about, setAbout] = useState(initial.about);
  const [skills, setSkills] = useState(initial.skills);
  const [interests, setInterests] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const problems: string[] = [];
    if (about.trim().length < 10) {
      problems.push("Opis musi mieć co najmniej 10 znaków.");
    }
    if (!skills.trim()) {
      problems.push("Podaj przynajmniej jedną umiejętność.");
    }

    setErrors(problems);
    if (problems.length > 0) {
      return;
    }

    setSaving(true);
    try {
      await publishStudentAd({
        about: about.trim(),
        skills: skills.trim(),
        interests: interests.trim(),
      });
      router.push("/gielda/studenci");
    } catch {
      setErrors(["Nie udało się opublikować ogłoszenia. Spróbuj ponownie."]);
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-5">
      <div>
        <label htmlFor="ad-about" className={label}>
          O mnie
        </label>
        <textarea
          id="ad-about"
          rows={5}
          maxLength={1000}
          value={about}
          onChange={(event) => setAbout(event.target.value)}
          className={field}
        />
        <p className={hint}>
          Napisz, jakiej grupy szukasz i co możesz wnieść. Domyślnie
          wstawiamy opis z Twojego profilu.
        </p>
      </div>

      <div>
        <label htmlFor="ad-skills" className={label}>
          Umiejętności
        </label>
        <input
          id="ad-skills"
          maxLength={300}
          value={skills}
          onChange={(event) => setSkills(event.target.value)}
          className={field}
        />
        <p className={hint}>Oddziel przecinkami, np. React, SQL, Figma.</p>
      </div>

      <div>
        <label htmlFor="ad-interests" className={label}>
          Zainteresowania (opcjonalnie)
        </label>
        <input
          id="ad-interests"
          maxLength={300}
          value={interests}
          onChange={(event) => setInterests(event.target.value)}
          className={field}
        />
      </div>

      {errors.length > 0 && (
        <ul role="alert" className="border-l-2 border-danger pl-4 text-sm text-danger">
          {errors.map((problem) => (
            <li key={problem}>{problem}</li>
          ))}
        </ul>
      )}

      <div className="flex flex-wrap items-center gap-4">
        <button
          type="submit"
          disabled={saving}
          className="min-h-11 rounded-[2px] bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-60"
        >
          {saving ? "Publikowanie…" : "Opublikuj ogłoszenie"}
        </button>
        <Link
          href="/gielda/studenci"
          className="text-sm font-medium underline underline-offset-4"
        >
          Anuluj
        </Link>
      </div>
    </form>
  );
}