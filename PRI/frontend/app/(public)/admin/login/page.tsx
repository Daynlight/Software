"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { AdminApiError, loginAdmin } from "../../../lib/admin-client";

const fieldClassName =
  "w-full rounded-[2px] border border-border bg-background px-4 py-[13px] text-[15px] leading-5 text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      await loginAdmin(email.trim(), password);
      router.push("/admin");
    } catch (cause) {
      setError(
        cause instanceof AdminApiError && cause.status === 401
          ? "Nieprawidłowy e-mail lub hasło."
          : "Nie udało się zalogować. Spróbuj ponownie.",
      );
      setSubmitting(false);
    }
  }

  return (
    <div className="flex flex-1 items-center justify-center px-4 py-10">
      <div className="flex w-full max-w-[560px] flex-col gap-6 rounded-[20px] border border-border bg-surface p-6 sm:p-10">
        <h1 className="text-center font-inter text-[22px] font-semibold">
          Logowanie administratora
        </h1>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <label className="flex flex-col gap-1 text-sm">
            E-mail
            <input
              type="email"
              autoComplete="username"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={fieldClassName}
            />
          </label>

          <label className="flex flex-col gap-1 text-sm">
            Hasło
            <input
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={fieldClassName}
            />
          </label>

          {error && (
            <p role="alert" className="text-sm text-danger">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="cursor-pointer rounded-[2px] bg-primary px-6 py-[13px] text-[15px] font-semibold text-primary-foreground disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            {submitting ? "Logowanie…" : "Zaloguj"}
          </button>
        </form>
      </div>
    </div>
  );
}