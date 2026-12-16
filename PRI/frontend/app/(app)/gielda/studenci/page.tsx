"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import GieldaTabs from "../../../components/groups/GieldaTabs";
import { canUseGroups } from "../../../lib/roles";
import { useMyGroup } from "../../../lib/use-my-group";
import {
  fetchStudentAds,
  ListedStudentAd,
  inviteStudent,
  respondToInvitation,
  StudentAdFilters,
  withdrawStudentAd,
} from "../../../lib/student-ads-client";
import { useSessionUser } from "../../../lib/use-session-user";

const initialFilters: StudentAdFilters = { search: "", skill: "" };

const field =
  "min-h-11 w-full rounded-[2px] border border-field bg-white px-3 py-2 text-sm leading-5 text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";
const label = "mb-1 block text-xs font-semibold leading-4 text-muted";

export default function StudentAdsPage() {
  const user = useSessionUser();
  const [draft, setDraft] = useState<StudentAdFilters>(initialFilters);
  const [applied, setApplied] = useState<StudentAdFilters>(initialFilters);
  const [ads, setAds] = useState<ListedStudentAd[] | null>(null);

  const [error, setError] = useState("");
  const [responding, setResponding] = useState(false);
  const [notice, setNotice] = useState("");
  const userId = user?.id;
  
  const { group: myGroup, status: groupStatus, refresh } = useMyGroup(
    user && canUseGroups(user.role) ? user.id : null,
  );

  useEffect(() => {
    if (!userId) {
      return;
    }

    let active = true;

    void fetchStudentAds(applied).then((loaded) => {
      if (active) {
        setAds(loaded);
      }
    }).catch(() => {
      if (active) setError("Nie udało się pobrać ogłoszeń.");
    });

    return () => {
      active = false;
    };
  }, [applied, userId]);

  if (!user) {
    return (
      <p role="status" className="text-muted">
        Sprawdzanie sesji…
      </p>
    );
  }

  const canPublish =
    canUseGroups(user.role) && groupStatus === "ready" && !myGroup;

  const canInvite =
    myGroup !== null &&
    myGroup.leader.id === user.id &&
    !myGroup.isFull &&
    !myGroup.isLocked;

  async function handleWithdraw() {
    setError("");
    try {
      await withdrawStudentAd();
      setApplied({ ...applied });
    } catch {
      setError("Nie udało się wycofać ogłoszenia.");
    }
  }

  async function handleInvite(adId: string, groupId: string) {
    setError("");
    try {
      await inviteStudent(adId, groupId);
      setApplied({ ...applied });
    } catch {
      setError("Nie udało się wysłać zaproszenia.");
    }
  }

  async function respond(adId: string, groupId: string, decision: "accept" | "reject") {
    setResponding(true);
    setError("");
    setNotice("");
    try {
      await respondToInvitation(adId, groupId, decision);
      if (decision === "accept") {
        setNotice("Zaproszenie przyjęte. Jesteś w grupie.");
        void refresh();
      } else {
        setNotice("Zaproszenie odrzucone.");
      }
      setAds(null);
      setApplied(current => ({ ...current }));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Nie udało się odpowiedzieć na zaproszenie.");
    } finally {
      setResponding(false);
    }
  }

  function applyFilters(next: StudentAdFilters) {
    setError("");
    setAds(null);
    setDraft(next);
    setApplied(next);
  }

  return (
    <div>

      <header className="border-b border-foreground pb-8">
        <p className="font-serif text-xl italic leading-6 text-muted">
          Studenci szukający grupy
        </p>
        <h1 className="mt-3 max-w-[20ch] font-serif text-[42px] leading-[1.02] tracking-[-0.01em] sm:text-[52px]">
          Znajdź osoby do swojego zespołu.
        </h1>
        <p className="mt-5 max-w-[60ch] text-base leading-7 text-muted">
          Przeglądaj ogłoszenia studentów, którzy nie mają jeszcze grupy,
          i filtruj je po umiejętnościach.
        </p>
       </header>

      <div className="mt-8">
        <GieldaTabs active="students" />
      </div>

      {error && <p role="alert" className="mt-6">{error}</p>}
      {notice && <p role="status" className="mt-6 font-medium text-success">{notice}</p>}

      <form
        aria-label="Filtry ogłoszeń studentów"
        onSubmit={(event) => {
          event.preventDefault();
          applyFilters(draft);
        }}
        className="mt-6 grid gap-4 border-y border-foreground py-5 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_auto] md:items-end"
      >
        <div>
          <label htmlFor="ad-search" className={label}>
            Szukaj
          </label>
          <input
            id="ad-search"
            type="search"
            autoComplete="off"
            value={draft.search}
            onChange={(event) =>
              setDraft({ ...draft, search: event.target.value })
            }
            placeholder="Imię, opis lub zainteresowania…"
            className={field}
          />
        </div>

        <div>
          <label htmlFor="ad-skill" className={label}>
            Umiejętność
          </label>
          <input
            id="ad-skill"
            type="search"
            autoComplete="off"
            value={draft.skill}
            onChange={(event) =>
              setDraft({ ...draft, skill: event.target.value })
            }
            placeholder="np. React"
            className={field}
          />
        </div>

        <div className="flex items-center gap-3">
          <button
            type="submit"
            className="min-h-10 rounded-[2px] bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            Filtruj
          </button>
          <button
            type="button"
            onClick={() => applyFilters(initialFilters)}
            className="min-h-10 text-sm font-medium underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            Wyczyść
          </button>
        </div>
      </form>

      <section aria-labelledby="student-ads-title" className="mt-8">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h2
            id="student-ads-title"
            className="font-serif text-[28px] leading-tight"
          >
            Ogłoszenia studentów
          </h2>
           {canPublish && (
            <Link
              href="/gielda/studenci/nowe"
              className="inline-flex min-h-11 items-center rounded-[2px] bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              Opublikuj ogłoszenie
            </Link>
          )}
          {ads && (
            <p className="text-sm text-muted" aria-live="polite">
              {ads.length === 0 ? "Brak wyników" : `Liczba ogłoszeń: ${ads.length}`}
            </p>
          )}
        </div>

        {!ads && !error && (
          <p role="status" className="py-10 text-muted">
            Pobieranie ogłoszeń…
          </p>
        )}

        {ads && ads.length === 0 && (
          <div className="mt-6 border-y border-border py-10">
            <p className="font-serif text-2xl">Brak pasujących ogłoszeń.</p>
            <p className="mt-2 max-w-[55ch] text-sm leading-6 text-muted">
              Zmień filtry, żeby zobaczyć więcej studentów.
            </p>
          </div>
        )}

        {ads && ads.length > 0 && (
          <ol className="mt-3">
            {ads.map((ad) => (
              <li
                key={ad.id}
                aria-labelledby={`ad-${ad.id}`}
                className="border-b border-border py-6 first:border-t"
              >
                <h3
                  id={`ad-${ad.id}`}
                  className="font-serif text-[24px] leading-tight"
                >
                  {ad.firstName} {ad.lastName}
                </h3>
                  {ad.userId === user.id && (
                  <p className="mt-1 text-xs font-semibold text-primary">
                    Twoje ogłoszenie
                  </p>
                )}
                <p className="mt-2 max-w-[62ch] text-sm leading-6 text-muted">
                  {ad.about}
                </p>
                <dl className="mt-4 flex flex-wrap gap-x-8 gap-y-1 text-sm leading-5">
                  <div className="flex gap-2">
                    <dt className="text-muted">Umiejętności</dt>
                    <dd className="font-medium">{ad.skills}</dd>
                  </div>
                  <div className="flex gap-2">
                    <dt className="text-muted">Zainteresowania</dt>
                    <dd className="font-medium">{ad.interests}</dd>
                  </div>
                </dl>
                {ad.invitations.length > 0 && (
                  <div className="mt-4 border-t border-border pt-3">
                    <p className="font-semibold">Zaproszenia do grup</p>
                    <p className="text-sm text-muted">
                      Po przyjęciu zaproszenia Twoje ogłoszenie i pozostałe zaproszenia znikną.
                    </p>
                    {ad.invitations.map(({ groupId, name }) => (
                      <div key={groupId} className="mt-3 flex flex-wrap items-center gap-4">
                        <span className="font-medium">{name}</span>
                        <button type="button" disabled={responding}
                          onClick={() => respond(ad.id, groupId, "accept")}
                          className="min-h-11 rounded-[2px] bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-60">
                          Zaakceptuj
                        </button>
                        <button type="button" disabled={responding}
                          onClick={() => respond(ad.id, groupId, "reject")}
                          className="min-h-11 text-sm font-medium text-danger underline underline-offset-4 disabled:opacity-60">
                          Odrzuć
                        </button>
                      </div>
                    ))}
                  </div>
                )}
                {ad.userId === user.id && (
                  <button
                    type="button"
                    onClick={handleWithdraw}
                    disabled={responding}
                    className="mt-4 text-sm font-medium underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  >
                    Wycofaj ogłoszenie
                  </button>
                )}
                {ad.userId !== user.id && canInvite && (
                  <div className="mt-4">
                    {ad.invited ? (
                      <p role="status" className="text-sm font-semibold text-success">
                        Zaproszenie wysłane
                      </p>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleInvite(ad.id, myGroup.id)}
                        className="min-h-11 rounded-[2px] bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                      >
                        Zaproś do grupy
                      </button>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}
