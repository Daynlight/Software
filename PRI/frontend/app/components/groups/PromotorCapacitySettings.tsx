"use client";

import { FormEvent, useEffect, useState } from "react";
import {
  fetchPromotorCapacity,
  PromotorCapacity,
  updatePromotorCapacity,
} from "../../lib/promotors-client";

export default function PromotorCapacitySettings() {
  const [capacity, setCapacity] = useState<PromotorCapacity | null>(null);
  const [maxProjects, setMaxProjects] = useState("");
  const [status, setStatus] = useState<"loading" | "ready" | "error">(
    "loading",
  );
  const [reloadKey, setReloadKey] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    fetchPromotorCapacity()
      .then((result) => {
        if (active) {
          setCapacity(result);
          setMaxProjects(String(result.maxProjects));
          setStatus("ready");
        }
      })
      .catch(() => {
        if (active) setStatus("error");
      });

    return () => {
      active = false;
    };
  }, [reloadKey]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsedLimit = Number(maxProjects);
    if (!Number.isInteger(parsedLimit) || parsedLimit < 0) {
      setError("Podaj nieujemną liczbę całkowitą.");
      return;
    }

    setSaving(true);
    setError(null);
    setMessage(null);

    try {
      const updated = await updatePromotorCapacity(parsedLimit);
      setCapacity(updated);
      setMaxProjects(String(updated.maxProjects));
      setMessage("Limit projektów został zapisany.");
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Nie udało się zapisać limitu projektów.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <section
      aria-labelledby="promotor-capacity-title"
      className="mt-6 border border-border bg-surface p-5"
    >
      <h2 id="promotor-capacity-title" className="font-serif text-2xl">
        Limit prowadzonych projektów
      </h2>
      <p className="mt-2 text-sm leading-6 text-muted">
        Limit pozostaje stały. Promotor jest widoczny dla studentów, gdy liczba
        zaakceptowanych projektów jest niższa od limitu.
      </p>

      {status === "loading" && (
        <p role="status" className="mt-3 text-sm text-muted">
          Pobieranie limitu…
        </p>
      )}

      {status === "error" && (
        <div role="alert" className="mt-3">
          <p className="text-sm text-danger">
            Nie udało się pobrać limitu projektów.
          </p>
          <button
            type="button"
            onClick={() => {
              setStatus("loading");
              setReloadKey((key) => key + 1);
            }}
            className="mt-2 text-sm underline"
          >
            Spróbuj ponownie
          </button>
        </div>
      )}

      {status === "ready" && capacity && (
        <form
          onSubmit={handleSubmit}
          className="mt-4 flex flex-wrap items-end gap-4"
        >
          <p className="mr-auto text-sm font-medium">
            Zaakceptowane projekty: {capacity.acceptedProjects} /{" "}
            {capacity.maxProjects}
          </p>
          <div>
            <label
              htmlFor="max-projects"
              className="mb-1 block text-sm text-muted"
            >
              Maksymalna liczba projektów
            </label>
            <input
              id="max-projects"
              type="number"
              min="0"
              max="2147483647"
              step="1"
              required
              value={maxProjects}
              onChange={(event) => {
                setMaxProjects(event.target.value);
                setError(null);
                setMessage(null);
              }}
              disabled={saving}
              className="min-h-10 w-32 rounded-[2px] border border-field bg-white px-3 py-2"
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="min-h-10 rounded-[2px] bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:cursor-not-allowed disabled:opacity-60"
          >
            {saving ? "Zapisywanie…" : "Zapisz limit"}
          </button>
        </form>
      )}

      {message && (
        <p role="status" className="mt-3 text-sm text-primary">
          {message}
        </p>
      )}
      {error && (
        <p role="alert" className="mt-3 text-sm text-danger">
          {error}
        </p>
      )}
    </section>
  );
}
