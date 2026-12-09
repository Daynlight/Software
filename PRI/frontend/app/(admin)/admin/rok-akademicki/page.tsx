"use client";

import { FormEvent, useState } from "react";
import {
  AcademicYearSettings,
  createAcademicYear,
  fetchAcademicYear,
  updateAcademicYear,
} from "../../../lib/academic-year-client";
import { AdminApiError } from "../../../lib/admin-client";

const fieldClassName =
  "rounded-[2px] border border-border bg-background px-3 py-2 text-sm";
const buttonClassName =
  "cursor-pointer self-start rounded-[2px] bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground disabled:opacity-60";

const emptySettings: AcademicYearSettings = {
  min_users_in_group: 3,
  max_users_in_group: 5,
  group_creation_starts_at: "",
  project_starts_at: "",
  defense_registration_starts_at: "",
  defense_starts_at: "",
  ends_at: null,
  is_active: true,
};

const dateFields = [
  { key: "group_creation_starts_at", label: "Start tworzenia grup" },
  { key: "project_starts_at", label: "Start projektu" },
  { key: "defense_registration_starts_at", label: "Zapisy na obrony" },
  { key: "defense_starts_at", label: "Początek obron" },
] as const;

const toDay = (value: string | null) => value?.slice(0, 10) ?? "";

export default function AcademicYearPage() {
  const [year, setYear] = useState("");
  const [form, setForm] = useState<AcademicYearSettings | null>(null);
  const [exists, setExists] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  function change(patch: Partial<AcademicYearSettings>) {
    setMessage("");
    setForm((current) => (current ? { ...current, ...patch } : current));
  }

  async function handleLoad(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");

    try {
      const found = await fetchAcademicYear(year.trim());
      setExists(Boolean(found));
      setForm(
        found
          ? {
              min_users_in_group: found.min_users_in_group,
              max_users_in_group: found.max_users_in_group,
              group_creation_starts_at: toDay(found.group_creation_starts_at),
              project_starts_at: toDay(found.project_starts_at),
              defense_registration_starts_at: toDay(
                found.defense_registration_starts_at,
              ),
              defense_starts_at: toDay(found.defense_starts_at),
              ends_at: toDay(found.ends_at) || null,
              is_active: found.is_active,
            }
          : emptySettings,
      );
    } catch {
      setError("Nie udało się pobrać roku akademickiego.");
    } finally {
      setBusy(false);
    }
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!form) return;

    setBusy(true);
    setError("");
    setMessage("");

    try {
      const save = exists ? updateAcademicYear : createAcademicYear;
      await save(year.trim(), form);
      setExists(true);
      setMessage("Zapisano.");
    } catch (cause) {
      setError(
        cause instanceof AdminApiError && cause.status === 400
          ? "Sprawdź limity i kolejność dat."
          : "Nie udało się zapisać.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex max-w-[420px] flex-col gap-4">
      <h1 className="text-[22px] font-semibold">Rok akademicki</h1>

      <form onSubmit={handleLoad} className="flex flex-col gap-3">
        <label className="flex flex-col gap-1 text-sm">
          Rok (np. 2026/2027)
          <input
            required
            pattern="\d{4}/\d{4}"
            value={year}
            onChange={(e) => {
              setYear(e.target.value);
              setForm(null);
            }}
            className={fieldClassName}
          />
        </label>
        <button type="submit" disabled={busy} className={buttonClassName}>
          Wczytaj
        </button>
      </form>

      {error && (
        <p role="alert" className="text-danger">
          {error}
        </p>
      )}

      {form && (
        <form onSubmit={handleSave} className="flex flex-col gap-3">
          <p className="text-sm text-muted">
            {exists
              ? "Edytujesz istniejący rok."
              : "Tego roku jeszcze nie ma, zostanie utworzony."}
          </p>

          <label className="flex flex-col gap-1 text-sm">
            Minimalna liczba osób w grupie
            <input
              type="number"
              min={1}
              required
              value={form.min_users_in_group}
              onChange={(e) =>
                change({ min_users_in_group: Number(e.target.value) })
              }
              className={fieldClassName}
            />
          </label>

          <label className="flex flex-col gap-1 text-sm">
            Maksymalna liczba osób w grupie
            <input
              type="number"
              min={form.min_users_in_group}
              required
              value={form.max_users_in_group}
              onChange={(e) =>
                change({ max_users_in_group: Number(e.target.value) })
              }
              className={fieldClassName}
            />
          </label>

          {dateFields.map((field) => (
            <label key={field.key} className="flex flex-col gap-1 text-sm">
              {field.label}
              <input
                type="date"
                required
                value={form[field.key]}
                onChange={(e) => change({ [field.key]: e.target.value })}
                className={fieldClassName}
              />
            </label>
          ))}

          <label className="flex flex-col gap-1 text-sm">
            Koniec roku (opcjonalnie)
            <input
              type="date"
              value={form.ends_at ?? ""}
              onChange={(e) => change({ ends_at: e.target.value || null })}
              className={fieldClassName}
            />
          </label>

          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={form.is_active}
              onChange={(e) => change({ is_active: e.target.checked })}
            />
            Rok aktywny (te limity obowiązują grupy)
          </label>

          {message && (
            <p role="status" className="text-sm">
              {message}
            </p>
          )}

          <button type="submit" disabled={busy} className={buttonClassName}>
            Zapisz
          </button>
        </form>
      )}
    </div>
  );
}