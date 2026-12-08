"use client";

import { FormEvent, useState } from "react";
import {
  AdminApiError,
  changeAdminPassword,
} from "../../../lib/admin-client";

const fieldClassName =
  "rounded-[2px] border border-border bg-background px-3 py-2 text-sm";

export default function AdminPasswordPage() {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [repeat, setRepeat] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSaved(false);

    if (next !== repeat) {
      setError("Nowe hasła nie są takie same.");
      return;
    }

    setSaving(true);

    try {
      await changeAdminPassword(current, next);
      setCurrent("");
      setNext("");
      setRepeat("");
      setSaved(true);
    } catch (cause) {
      setError(
        cause instanceof AdminApiError && cause.status === 400
          ? "Obecne hasło jest błędne albo nowe jest takie samo jak obecne."
          : "Nie udało się zmienić hasła.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-[22px] font-semibold">Zmiana hasła</h1>

      <form onSubmit={handleSubmit} className="flex max-w-[420px] flex-col gap-3">
        <label className="flex flex-col gap-1 text-sm">
          Obecne hasło
          <input
            type="password"
            autoComplete="current-password"
            required
            value={current}
            onChange={(e) => setCurrent(e.target.value)}
            className={fieldClassName}
          />
        </label>

        <label className="flex flex-col gap-1 text-sm">
          Nowe hasło (min. 8 znaków)
          <input
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            maxLength={72}
            value={next}
            onChange={(e) => setNext(e.target.value)}
            className={fieldClassName}
          />
        </label>

        <label className="flex flex-col gap-1 text-sm">
          Powtórz nowe hasło
          <input
            type="password"
            autoComplete="new-password"
            required
            value={repeat}
            onChange={(e) => setRepeat(e.target.value)}
            className={fieldClassName}
          />
        </label>

        {error && (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        )}
        {saved && (
          <p role="status" className="text-sm">
            Hasło zostało zmienione.
          </p>
        )}

        <button
          type="submit"
          disabled={saving}
          className="cursor-pointer self-start rounded-[2px] bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground disabled:opacity-60"
        >
          {saving ? "Zapisywanie…" : "Zmień hasło"}
        </button>
      </form>
    </div>
  );
}