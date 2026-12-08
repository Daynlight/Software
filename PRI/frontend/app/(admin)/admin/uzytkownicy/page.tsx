"use client";

import { useEffect, useState } from "react";
import {
  AdminUserRow,
  applyBulkAction,
  BulkAction,
  bulkActions,
  fetchUsers,
  roleLabels,
} from "../../../lib/admin-users-client";

const fieldClassName =
  "rounded-[2px] border border-border bg-background px-3 py-2 text-sm";

export default function AdminUsersPage() {
  const [users, setUsers] = useState<AdminUserRow[] | null>(null);
  const [search, setSearch] = useState("");
  const [role, setRole] = useState("");
  const [group, setGroup] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [action, setAction] = useState<BulkAction>("block");
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;

    fetchUsers().then((loaded) => {
      if (active) setUsers(loaded);
    });

    return () => {
      active = false;
    };
  }, []);

  const phrase = search.trim().toLowerCase();

  // wszystkie warunki musza byc spelnione jednoczesnie
  const visible = (users ?? []).filter((user) => {
    const text =
      `${user.firstName} ${user.lastName} ${user.email} ${user.studentNumber ?? ""}`.toLowerCase();

    if (!text.includes(phrase)) return false;
    if (role && user.role !== role) return false;
    if (group === "with" && !user.groupName) return false;
    if (group === "without" && user.groupName) return false;
    return true;
  });

  // dla zaznaczonych po filtrowaniu
  const chosen = visible
    .filter((user) => selected.includes(user.id))
    .map((user) => user.id);
  const allChosen = visible.length > 0 && chosen.length === visible.length;

  function toggle(id: string) {
    setMessage("");
    setSelected((ids) =>
      ids.includes(id) ? ids.filter((item) => item !== id) : [...ids, id],
    );
  }

  function toggleAll() {
    setMessage("");
    setSelected(allChosen ? [] : visible.map((user) => user.id));
  }

  async function handleApply() {
    if (!users) return;

    const question = `${bulkActions[action].label}. Liczba osób: ${chosen.length}. Kontynuować?`;
    if (!window.confirm(question)) return;

    setUsers(await applyBulkAction(users, chosen, action));
    setSelected([]);
    setMessage(
      `Zmieniono ${chosen.length} (tylko podgląd, bez zapisu w bazie).`,
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-[22px] font-semibold">Użytkownicy</h1>

      <p className="border border-border bg-surface p-3 text-sm">
        Dane przykładowe, zmiany nie są zapisywane.
      </p>

      <div className="flex flex-wrap gap-3">
        <label className="flex flex-col gap-1 text-sm">
          Szukaj
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="imię, e-mail, nr albumu"
            className={fieldClassName}
          />
        </label>

        <label className="flex flex-col gap-1 text-sm">
          Rola
          <select
            value={role}
            onChange={(e) => setRole(e.target.value)}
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

        <label className="flex flex-col gap-1 text-sm">
          Grupa
          <select
            value={group}
            onChange={(e) => setGroup(e.target.value)}
            className={fieldClassName}
          >
            <option value="">wszyscy</option>
            <option value="with">ma grupę</option>
            <option value="without">bez grupy</option>
          </select>
        </label>
      </div>

      {!users ? (
        <p className="text-muted">Ładowanie…</p>
      ) : (
        <>
          <p className="text-sm text-muted">
            Wyników: {visible.length} z {users.length}. Zaznaczonych:{" "}
            {chosen.length}
          </p>

          <div className="flex flex-wrap items-end gap-3">
            <label className="flex flex-col gap-1 text-sm">
              Operacja na zaznaczonych
              <select
                value={action}
                onChange={(e) => setAction(e.target.value as BulkAction)}
                className={fieldClassName}
              >
                {Object.entries(bulkActions).map(([value, item]) => (
                  <option key={value} value={value}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>

            <button
              type="button"
              disabled={chosen.length === 0}
              onClick={handleApply}
              className="cursor-pointer rounded-[2px] bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground disabled:cursor-default disabled:bg-placeholder"
            >
              Wykonaj
            </button>
          </div>

          {message && (
            <p role="status" className="text-sm">
              {message}
            </p>
          )}

          <div className="overflow-x-auto">
            <table className="w-full border border-border bg-surface text-left text-sm">
              <thead>
                <tr className="border-b border-border">
                  <th className="p-3">
                    <input
                      type="checkbox"
                      checked={allChosen}
                      onChange={toggleAll}
                      aria-label="Zaznacz wszystkie przefiltrowane"
                    />
                  </th>
                  <th className="p-3">Imię i nazwisko</th>
                  <th className="p-3">Nr albumu</th>
                  <th className="p-3">E-mail</th>
                  <th className="p-3">Rola</th>
                  <th className="p-3">Grupa</th>
                  <th className="p-3">Konto</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((user) => (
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
                    <td className="p-3">{user.email}</td>
                    <td className="p-3">{roleLabels[user.role]}</td>
                    <td className="p-3">{user.groupName ?? "—"}</td>
                    <td className="p-3">
                      {user.blocked ? "zablokowane" : "aktywne"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}