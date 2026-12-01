"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import GroupEditForm from "../../components/groups/GroupEditForm";
import GroupMembers from "../../components/groups/GroupMembers";
import JoinRequestInbox from "../../components/groups/JoinRequestInbox";
import LeaveGroupButton from "../../components/groups/LeaveGroupButton";
import PromotorSelection from "../../components/groups/PromotorSelection";
import { useMyGroup } from "../../lib/use-my-group";
import { useSessionUser } from "../../lib/use-session-user";

type SessionUserWithRole = {
  id: string;
  role?: string;
};

type AcceptedPromotorRequest = {
  id: string;
  groupId: string;
  groupName: string;
  status: "PENDING" | "ACCEPTED" | "REJECTED";
  createdAt: string;
};

function PromotorAcceptedGroupsView() {
  const [acceptedGroups, setAcceptedGroups] = useState<
    AcceptedPromotorRequest[]
  >([]);
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);

  async function loadAccepted() {
    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/promotors/requests?status=ACCEPTED", {
        credentials: "include",
      });

      if (!res.ok) {
        throw new Error("Nie udało się pobrać zaakceptowanych grup.");
      }

      const data: AcceptedPromotorRequest[] = await res.json();

      setAcceptedGroups(data);
      setSelectedGroupId((prev) =>
        prev && data.some((item) => item.groupId === prev)
          ? prev
          : (data[0]?.groupId ?? null),
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Nie udało się pobrać zaakceptowanych grup.",
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;

    async function init() {
      setLoading(true);
      setError(null);

      try {
        const res = await fetch("/api/promotors/requests?status=ACCEPTED", {
          credentials: "include",
        });

        if (!res.ok) {
          throw new Error("Nie udało się pobrać zaakceptowanych grup.");
        }

        const data: AcceptedPromotorRequest[] = await res.json();
        if (!active) return;

        setAcceptedGroups(data);
        setSelectedGroupId((prev) =>
          prev && data.some((item) => item.groupId === prev)
            ? prev
            : (data[0]?.groupId ?? null),
        );
      } catch (err) {
        if (!active) return;
        setError(
          err instanceof Error
            ? err.message
            : "Nie udało się pobrać zaakceptowanych grup.",
        );
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void init();
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return <p role="status" className="text-muted">Pobieranie grup…</p>;
  }

  if (error) {
    return (
      <div role="alert" className="max-w-[60ch] border-l-2 border-danger py-2 pl-4">
        <p className="text-sm text-danger">{error}</p>
      </div>
    );
  }

  if (acceptedGroups.length === 0) {
    return (
      <div className="max-w-[60ch]">
        <p className="font-serif text-xl italic leading-6 text-muted">
          Panel promotora
        </p>
        <h1 className="mt-3 font-serif text-[42px] leading-[1.03]">
          Nie masz jeszcze zaakceptowanej grupy.
        </h1>
        <p className="mt-4 text-base leading-7 text-muted">
          Gdy zaakceptujesz zgłoszenie zespołu w zakładce zgłoszeń, grupa
          pojawi się w tym miejscu.
        </p>
        <Link
          href="/zgloszenia"
          className="mt-6 inline-flex min-h-11 items-center rounded-[2px] bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground"
        >
          Przejdź do zgłoszeń
        </Link>
      </div>
    );
  }

  const activeGroup =
    acceptedGroups.find((item) => item.groupId === selectedGroupId) ??
    acceptedGroups[0];

  const editableGroupStub = {
    id: activeGroup.groupId,
    name: activeGroup.groupName,
    description: "",
  } as unknown as Parameters<typeof GroupEditForm>[0]["group"];

  return (
    <div>
      <header className="border-b border-foreground pb-8">
        <p className="font-serif text-xl italic leading-6 text-muted">
          Moja grupa
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <h1 className="max-w-[22ch] font-serif text-[44px] leading-[1.02] tracking-[-0.01em]">
            {activeGroup.groupName || `Grupa ${activeGroup.groupId}`}
          </h1>
          <span className="inline-flex items-center rounded-[2px] border border-primary px-2.5 py-1 text-xs font-semibold text-primary">
            Promotor
          </span>
        </div>
        <p className="mt-4 max-w-[65ch] text-base leading-7 text-muted">
          Zgłoszenie zaakceptowane{" "}
          {new Date(activeGroup.createdAt).toLocaleDateString("pl-PL")}.
        </p>

        <div className="mt-6 flex flex-wrap items-center gap-4">
          {!editing && (
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="min-h-10 rounded-[2px] border border-primary px-4 py-2 text-sm font-semibold text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              Edytuj dane
            </button>
          )}
        </div>

        {editing && (
          <GroupEditForm
            group={editableGroupStub}
            onCancel={() => setEditing(false)}
            onUpdated={() => {
              setEditing(false);
              void loadAccepted();
            }}
          />
        )}

        <dl className="mt-6 flex flex-wrap gap-x-10 gap-y-2 text-sm leading-5">
          <div className="flex gap-2">
            <dt className="text-muted">Rola</dt>
            <dd className="font-medium">promotor (uprawnienia lidera)</dd>
          </div>
          <div className="flex gap-2">
            <dt className="text-muted">Zaakceptowane grupy</dt>
            <dd className="font-medium">{acceptedGroups.length}</dd>
          </div>
        </dl>

        {acceptedGroups.length > 1 && (
          <div className="mt-6 flex flex-wrap gap-2">
            {acceptedGroups.map((item) => {
              const isSelected = item.groupId === activeGroup.groupId;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setEditing(false);
                    setSelectedGroupId(item.groupId);
                  }}
                  className={`min-h-10 px-4 py-2 text-xs font-semibold ${
                    isSelected
                      ? "bg-primary text-primary-foreground"
                      : "border border-foreground hover:bg-black/5"
                  }`}
                >
                  {item.groupName || `Grupa ${item.groupId}`}
                </button>
              );
            })}
          </div>
        )}
      </header>

      <section aria-labelledby="promotor-group-members" className="mt-8">
        <h2 id="promotor-group-members" className="font-serif text-2xl">
          Członkowie
        </h2>
        <div className="mt-3">
          <GroupMembers groupId={activeGroup.groupId} />
        </div>
      </section>

      <section aria-labelledby="promotor-group-promotors" className="mt-8">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h2 id="promotor-group-promotors" className="font-serif text-2xl">
            Promotorzy
          </h2>
          <p className="text-sm text-muted">
            Zarządzaj zgłoszeniem promotora dla grupy
          </p>
        </div>
        <PromotorSelection
          groupId={activeGroup.groupId}
          isLeader={true}
          onSent={() => void loadAccepted()}
          onChanged={() => void loadAccepted()}
        />
      </section>

      <section aria-labelledby="promotor-group-requests" className="mt-8">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h2 id="promotor-group-requests" className="font-serif text-2xl">
            Oczekujące prośby
          </h2>
          <Link
            href="/zgloszenia"
            className="text-sm font-medium text-primary underline underline-offset-4"
          >
            Otwórz pełną listę
          </Link>
        </div>
        <div className="mt-3">
          <JoinRequestInbox
            groupId={activeGroup.groupId}
            onChanged={() => void loadAccepted()}
          />
        </div>
      </section>
    </div>
  );
}

export default function MyGroupPage() {
  const user = useSessionUser() as SessionUserWithRole | null;
  const isPromotor = user?.role?.toUpperCase() === "PROMOTOR";

  const { status, group, error, refresh } = useMyGroup(
    isPromotor ? null : (user?.id ?? null),
  );
  const [editing, setEditing] = useState(false);

  if (!user) {
    return <p className="text-muted">Sprawdzanie sesji…</p>;
  }

  if (isPromotor) {
    return <PromotorAcceptedGroupsView />;
  }

  if (status === "loading" || status === "idle") {
    return <p role="status" className="text-muted">Pobieranie Twojej grupy…</p>;
  }

  if (status === "error") {
    return (
      <div role="alert" className="max-w-[60ch] border-l-2 border-danger py-2 pl-4">
        <p className="text-sm text-danger">
          {error ?? "Nie udało się pobrać Twojej grupy."}
        </p>
        <button
          type="button"
          onClick={() => void refresh()}
          className="mt-2 text-sm underline"
        >
          Spróbuj ponownie
        </button>
      </div>
    );
  }

  if (!group) {
    return (
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
        <div>
          <p className="font-serif text-xl italic leading-6 text-muted">
            Moja grupa
          </p>
          <h1 className="mt-3 max-w-[17ch] font-serif text-[42px] leading-[1.03] sm:text-[52px]">
            Nie masz jeszcze grupy.
          </h1>
          <p className="mt-5 max-w-[58ch] text-base leading-7 text-muted">
            Dołącz do istniejącej grupy na giełdzie albo załóż własną. Jako lider
            zaprosisz osoby, z którymi chcesz pracować.
          </p>
          <div className="mt-7 flex flex-wrap gap-4">
            <Link
              href="/gielda"
              className="inline-flex min-h-11 items-center rounded-[2px] bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              Przejdź do giełdy
            </Link>
            <Link
              href="/gielda/nowa"
              className="inline-flex min-h-11 items-center border border-primary px-6 py-3 text-sm font-semibold text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              Utwórz grupę
            </Link>
          </div>
        </div>

        <aside className="border-t border-foreground pt-4">
          <p className="font-serif text-xl">Jak to działa</p>
          <ol className="mt-3 list-decimal space-y-3 pl-5 text-sm leading-6 text-muted">
            <li>Wybierz grupę, której temat Ci odpowiada.</li>
            <li>Wyślij prośbę o dołączenie i poczekaj na decyzję lidera.</li>
            <li>Po akceptacji zobaczysz tutaj skład i zgłoszenia.</li>
          </ol>
        </aside>
      </div>
    );
  }

  const isLeader = group.leader.id === user.id;

  return (
    <div>
      <header className="border-b border-foreground pb-8">
        <div className="flex flex-wrap items-start justify-between gap-6">
          <div>
            <p className="font-serif text-xl italic leading-6 text-muted">
              Moja grupa
            </p>
            <h1 className="mt-3 max-w-[20ch] font-serif text-[44px] leading-[1.02] tracking-[-0.01em]">
              {group.name}
            </h1>
          </div>
          <div className="flex items-end gap-3">
            <span
              aria-hidden="true"
              className="font-logo text-[54px] leading-none text-primary"
            >
              {group.freeSlots}
            </span>
            <span className="pb-1 text-xs leading-5 text-muted">
              {group.isFull ? "komplet" : "wolne miejsca"}
            </span>
          </div>
        </div>

        <p className="mt-5 max-w-[70ch] text-base leading-7 text-muted">
          {group.description}
        </p>

        <div className="mt-6 flex flex-wrap items-center gap-4">
          {isLeader && !editing && (
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="min-h-10 rounded-[2px] border border-primary px-4 py-2 text-sm font-semibold text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              Edytuj dane
            </button>
          )}
          <LeaveGroupButton group={group} isLeader={isLeader} />
        </div>

        {editing && (
          <GroupEditForm
            group={group}
            onCancel={() => setEditing(false)}
            onUpdated={() => {
              setEditing(false);
              void refresh();
            }}
          />
        )}

        <dl className="mt-6 flex flex-wrap gap-x-10 gap-y-2 text-sm leading-5">
          <div className="flex gap-2">
            <dt className="text-muted">Lider</dt>
            <dd className="font-medium">
              {group.leader.firstName} {group.leader.lastName}
            </dd>
          </div>
          <div className="flex gap-2">
            <dt className="text-muted">Skład</dt>
            <dd className="font-medium">
              {group.memberCount} z {group.maxMembers} osób
            </dd>
          </div>
          <div className="flex gap-2">
            <dt className="text-muted">Rola</dt>
            <dd className="font-medium">{isLeader ? "lider" : "członek"}</dd>
          </div>
        </dl>
      </header>

      <section aria-labelledby="members-title" className="mt-8">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h2 id="members-title" className="font-serif text-2xl">
            Członkowie
          </h2>
          <p className="text-sm text-muted">
            {group.memberCount} z {group.maxMembers} osób
          </p>
        </div>
        <div className="mt-3">
          <GroupMembers groupId={group.id} />
        </div>
      </section>

      <section aria-labelledby="promotors-title" className="mt-8">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h2 id="promotors-title" className="font-serif text-2xl">
            Promotorzy
          </h2>
          <p className="text-sm text-muted">
            Wybierz promotora i wyślij zgłoszenie grupy
          </p>
        </div>
        <PromotorSelection
          groupId={group.id}
          isLeader={isLeader}
          onSent={() => void refresh()}
          onChanged={() => void refresh()}
        />
      </section>

      <div className="mt-8 grid gap-10 lg:grid-cols-[minmax(0,1fr)_300px]">
        <section aria-labelledby="requests-title">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h2 id="requests-title" className="font-serif text-2xl">
              {isLeader ? "Oczekujące prośby" : "Zgłoszenia"}
            </h2>
            {isLeader && (
              <Link
                href="/zgloszenia"
                className="text-sm font-medium text-primary underline underline-offset-4"
              >
                Otwórz pełną listę
              </Link>
            )}
          </div>

          {isLeader ? (
            <div className="mt-3">
              <JoinRequestInbox groupId={group.id} onChanged={() => void refresh()} />
            </div>
          ) : (
            <p className="mt-4 max-w-[58ch] text-sm leading-6 text-muted">
              Zgłoszenia widzi lider grupy. Jeśli chcesz zaprosić kogoś do
              zespołu, poproś lidera o dodanie osoby.
            </p>
          )}
        </section>

        <aside className="border-t border-foreground pt-4">
          <h2 className="font-serif text-xl">Co dalej</h2>
          <p className="mt-3 text-sm leading-6 text-muted">
            Skład grupy możesz uzupełniać prośbami z giełdy. Pamiętaj, że po
            szóstym członku grupa jest pełna.
          </p>
          {!isLeader && (
            <Link
              href="/gielda"
              className="mt-4 inline-block text-sm font-semibold text-primary underline underline-offset-4"
            >
              Zobacz inne grupy
            </Link>
          )}
        </aside>
      </div>
    </div>
  );
}
