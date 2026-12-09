"use client";

import { useEffect, useState } from "react";
import {
  AdminUserPage,
  fetchUsers,
  roleLabels,
  setPromotorRole,
} from "../../../lib/admin-users-client";

const fieldClassName =
  "rounded-[2px] border border-border bg-background px-3 py-2 text-sm";
const buttonClassName =
  "cursor-pointer rounded-[2px] border border-border px-4 py-2 text-sm disabled:cursor-default disabled:opacity-50";

export default function AdminUsersPage() {
  const [data, setData] = useState<AdminUserPage | null>(null);
  const [search, setSearch] = useState("");
  const [role, setRole] = useState("");
  const [page, setPage] = useState(1);
  const [version, setVersion] = useState(0);
  const [selected, setSelected] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    fetchUsers({ search: search.trim(), role, page })
      .then((loaded) => {
        if (!active) return;
        setData(loaded);
        setError("");
      })
      .catch(() => {
        if (active) setError("Nie udało się pobrać użytkowników.");
      });

    return () => {
      active = false;
    };
  }, [search, role, page, version]);

  const users = data?.items ?? [];
  const allChosen = users.length > 0 && selected.length === users.length;

  // po zmianie filtra lub strony czysci zaznaczenie
  function resetSelection() {
    setSelected([]);
    setMessage("");
  }

  function changeFilter(set: (value: string) => void, value: string) {
    set(value);
    setPage(1);
    resetSelection();
  }

  function changePage(next: number) {
    setPage(next);
    resetSelection();
  }

  function toggle(id: string) {
    setMessage("");
    setSelected((ids) =>
      ids.includes(id) ? ids.filter((item) => item !== id) : [...ids, id],
    );
  }

  async function changePromotorRole(enabled: boolean) {
    const label = enabled ? "Nadać" : "Odebrać";
    const question = `${label} rolę promotora? Liczba osób: ${selected.length}.`;
    if (!window.confirm(question)) return;

    setBusy(true);
    setError("");

    try {
      const result = await setPromotorRole(selected, enabled);
      setSelected([]);
      setMessage(`Zapisano. Liczba osób: ${result.updated}.`);
      setVersion((value) => value + 1);
    } catch {
      setError("Nie udało się zmienić roli.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-[22px] font-semibold">Użytkownicy</h1>

      <div className="flex flex-wrap gap-3">
        <label className="flex flex-col gap-1 text-sm">
          Szukaj
          <input
            type="search"
            maxLength={100}
            value={search}
            onChange={(e) => changeFilter(setSearch, e.target.value)}
            placeholder="imię, e-mail, nr albumu"
            className={fieldClassName}
          />
        </label>

        <label className="flex flex-col gap-1 text-sm">
          Rola
          <select
            value={role}
            onChange={(e) => changeFilter(setRole, e.target.value)}
            className={fieldClassName}
          >
            <option value="">wszystkie</option>
            {Object.entries(roleLabels).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {error && (
        <p role="alert" className="text-danger">
          {error}
        </p>
      )}
      {message && (
        <p role="status" className="text-sm">
          {message}
        </p>
      )}

      {!data ? (
        !error && <p className="text-muted">Ładowanie…</p>
      ) : (
        <>
          <p className="text-sm text-muted">
            Znaleziono: {data.total}. Zaznaczonych: {selected.length}
          </p>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              disabled={busy || selected.length === 0}
              onClick={() => changePromotorRole(true)}
              className={buttonClassName}
            >
              Nadaj rolę promotora
            </button>
            <button
              type="button"
              disabled={busy || selected.length === 0}
              onClick={() => changePromotorRole(false)}
              className={buttonClassName}
            >
              Odbierz rolę promotora
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border border-border bg-surface text-left text-sm">
              <thead>
                <tr className="border-b border-border">
                  <th className="p-3">
                    <input
                      type="checkbox"
                      checked={allChosen}
                      onChange={() =>
                        setSelected(
                          allChosen ? [] : users.map((user) => user.id),
                        )
                      }
                      aria-label="Zaznacz wszystkich na stronie"
                    />
                  </th>
                  <th className="p-3">Imię i nazwisko</th>
                  <th className="p-3">Nr albumu</th>
                  <th className="p-3">E-mail</th>
                  <th className="p-3">Rola</th>
                </tr>
              </thead>
              <tbody>
                {users.map((user) => (
                  <tr key={user.id} className="border-b border-border">
                    <td className="p-3">
                      <input
                        type="checkbox"
                        checked={selected.includes(user.id)}
                        onChange={() => toggle(user.id)}
                        aria-label={`Zaznacz: ${user.firstName} ${user.lastName}`}
                      />
                    </td>
                    <td className="p-3">
                      {user.firstName} {user.lastName}
                    </td>
                    <td className="p-3">{user.studentNumber ?? "—"}</td>
                    <td className="p-3">{user.email ?? "—"}</td>
                    <td className="p-3">{roleLabels[user.role]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex items-center gap-3 text-sm">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => changePage(page - 1)}
              className={buttonClassName}
            >
              Poprzednia
            </button>
            <span>
              Strona {page} z {Math.max(data.totalPages, 1)}
            </span>
            <button
              type="button"
              disabled={page >= data.totalPages}
              onClick={() => changePage(page + 1)}
              className={buttonClassName}
            >
              Następna
            </button>
          </div>
        </>
      )}
    </div>
  );
}