"use client";

import { FormEvent, useEffect, useState } from "react";
import {
  Admin,
  AdminApiError,
  createAdmin,
  fetchCurrentAdmin,
  listAdmins,
  removeAdmin,
  setAdminActive,
} from "../../../lib/admin-client";

const fieldClassName =
  "rounded-[2px] border border-border bg-background px-3 py-2 text-sm";
const buttonClassName =
  "cursor-pointer rounded-[2px] border border-border px-3 py-1 text-sm disabled:opacity-60";

export default function AdminsPage() {
  const [admins, setAdmins] = useState<Admin[] | null>(null);
  const [myId, setMyId] = useState("");
  const [failed, setFailed] = useState(false);
  const [version, setVersion] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  useEffect(() => {
    let active = true;

    Promise.all([listAdmins(), fetchCurrentAdmin()])
      .then(([loaded, me]) => {
        if (!active) return;
        setAdmins(loaded);
        setMyId(me.id);
      })
      .catch(() => {
        if (active) setFailed(true);
      });

    return () => {
      active = false;
    };
  }, [version]);

  async function run(action: () => Promise<unknown>) {
    setBusy(true);
    setError(null);

    try {
      await action();
      setVersion((value) => value + 1);
      return true;
    } catch (cause) {
      const status = cause instanceof AdminApiError ? cause.status : 0;
      setError(
        status === 409
          ? "Konto z tym adresem e-mail już istnieje."
          : status === 400
            ? "Sprawdź e-mail i hasło (od 8 do 72 znaków)."
            : "Nie udało się wykonać operacji.",
      );
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const created = await run(() =>
      createAdmin({
        email: email.trim(),
        password,
        name: name.trim() || undefined,
      }),
    );

    if (created) {
      setName("");
      setEmail("");
      setPassword("");
    }
  }

  function handleRemove(admin: Admin) {
    if (window.confirm(`Usunąć konto ${admin.email}?`)) {
      run(() => removeAdmin(admin.id));
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-[22px] font-semibold">Administratorzy</h1>

      {failed && (
        <p role="alert" className="text-danger">
          Nie udało się pobrać listy administratorów.
        </p>
      )}

      {error && (
        <p role="alert" className="text-danger">
          {error}
        </p>
      )}

      {!failed && !admins && <p className="text-muted">Ładowanie…</p>}

      {admins && (
        <div className="overflow-x-auto">
          <table className="w-full border border-border bg-surface text-left text-sm">
            <thead>
              <tr className="border-b border-border">
                <th className="p-3">Imię</th>
                <th className="p-3">E-mail</th>
                <th className="p-3">Status</th>
                <th className="p-3">Akcje</th>
              </tr>
            </thead>
            <tbody>
              {admins.map((admin) => (
                <tr key={admin.id} className="border-b border-border">
                  <td className="p-3">{admin.name || "—"}</td>
                  <td className="p-3">{admin.email}</td>
                  <td className="p-3">
                    {admin.isActive ? "aktywne" : "wyłączone"}
                  </td>
                  <td className="p-3">
                    {admin.id === myId ? (
                      <span className="text-muted">to Twoje konto</span>
                    ) : (
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            run(() => setAdminActive(admin.id, !admin.isActive))
                          }
                          className={buttonClassName}
                        >
                          {admin.isActive ? "Wyłącz" : "Włącz"}
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleRemove(admin)}
                          className={`${buttonClassName} text-danger`}
                        >
                          Usuń
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <h2 className="mt-4 text-lg font-semibold">Dodaj administratora</h2>

      <form onSubmit={handleCreate} className="flex max-w-[420px] flex-col gap-3">
        <label className="flex flex-col gap-1 text-sm">
          Imię (opcjonalnie)
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={fieldClassName}
          />
        </label>

        <label className="flex flex-col gap-1 text-sm">
          E-mail
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={fieldClassName}
          />
        </label>

        <label className="flex flex-col gap-1 text-sm">
          Hasło startowe (min. 8 znaków)
          <input
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            maxLength={72}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={fieldClassName}
          />
        </label>

        <button
          type="submit"
          disabled={busy}
          className="cursor-pointer self-start rounded-[2px] bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground disabled:opacity-60"
        >
          Dodaj
        </button>
      </form>
    </div>
  );
}