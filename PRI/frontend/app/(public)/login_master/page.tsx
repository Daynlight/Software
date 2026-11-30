"use client";

import { FormEvent, Suspense, useState } from "react";
import { useRouter } from "next/navigation";
import LoginError from "../../components/LoginError";

const fieldClassName =
  "w-full max-w-[446px] rounded-[2px] border border-border bg-background px-4 py-[13px] text-left text-[15px] leading-5 text-foreground placeholder:text-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";

export default function LoginPage() {
  const router = useRouter();
  const [id, setId] = useState("");
  const [masterKey, setMasterKey] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const res = await fetch("/api/auth/usos/login_master", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        credentials: "include",
        body: JSON.stringify({
          id: id.trim(),
          master_key: masterKey,
        }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setError(data?.message ?? "Logowanie przez Master Key nie powiodło się");
        setSubmitting(false);
        return;
      }

      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("Nie udało się połączyć z serwerem");
      setSubmitting(false);
    }
  }

  return (
    <div className="flex flex-1 items-center justify-center px-4 py-10 md:px-11">
      <div className="flex w-full max-w-[1048px] flex-col items-center justify-center gap-6 rounded-[20px] border border-border bg-surface p-6 text-center sm:min-h-[422px] sm:p-[57px]">
        <span className="font-logo text-[56px] leading-[72px]">PRI 2.0</span>

        <h1 className="font-inter text-[22px] font-semibold leading-[27px]">
          System obsługi Projektu Inżynierskiego
        </h1>

        <form
          onSubmit={handleSubmit}
          className="flex w-full flex-col items-center gap-3"
        >
          <input
            type="text"
            name="id"
            value={id}
            onChange={(e) => setId(e.target.value)}
            required
            placeholder="USOS ID"
            aria-label="USOS ID"
            className={fieldClassName}
          />
          <input
            type="password"
            name="master_key"
            value={masterKey}
            onChange={(e) => setMasterKey(e.target.value)}
            required
            placeholder="Master Key"
            aria-label="Master Key"
            className={fieldClassName}
          />
          {error && (
            <p className="w-full max-w-[446px] text-sm text-red-500">{error}</p>
          )}
          <button
            type="submit"
            disabled={submitting}
            className="mt-1 flex w-full max-w-[446px] cursor-pointer items-center justify-center rounded-[2px] bg-primary px-6 py-[13px] text-[15px] font-semibold leading-5 text-primary-foreground disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            {submitting ? "Logowanie..." : "Zaloguj przez Master Key"}
          </button>
        </form>

        <Suspense fallback={null}>
          <LoginError />
        </Suspense>

        <p className="font-inter text-sm leading-[17px] text-muted">
          Dane o roli i grupach zajęciowych zostaną pobrane z USOS
        </p>
      </div>
    </div>
  );
}
