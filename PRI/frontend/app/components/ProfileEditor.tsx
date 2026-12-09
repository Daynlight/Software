"use client";

import ProfileForm from "./ProfileForm";
import { useProfile } from "../lib/use-profile";
import { useSessionUser } from "../lib/use-session-user";

export default function ProfileEditor() {
  const user = useSessionUser();
  const { profile, failed, retry } = useProfile(Boolean(user));

  if (!user) {
    return <p className="text-muted">Sprawdzanie sesji…</p>;
  }

  if (failed) {
    return (
      <div role="alert">
        <p className="text-sm text-danger">Nie udało się pobrać profilu.</p>
        <button type="button" onClick={retry} className="mt-2 text-sm underline">
          Spróbuj ponownie
        </button>
      </div>
    );
  }

  if (!profile) {
    return (
      <p role="status" className="text-muted">
        Pobieranie profilu…
      </p>
    );
  }

  return (
    <ProfileForm
      user={{
        firstName: user.firstName,
        lastName: user.lastName,
        indexNumber: user.studentNumber ?? "—",
        email: user.email ?? "—",
        photoUrl: user.photoUrl,
        studentType: user.studentType ?? null,
        about: profile.about,
        skills: profile.skills,
      }}
    />
  );
}
