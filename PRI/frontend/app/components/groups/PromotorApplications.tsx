"use client";

import { FormEvent, useEffect, useState } from "react";
import {
  cancelRequest,
  fetchGroupRequests,
  PromotorRequest,
} from "../../lib/promotors-client";
import { PromotorDraft, usePromotorDrafts } from "../../lib/promotor-drafts";
import ProposalCard from "./ProposalCard";
import RequestStatusBadge from "./RequestStatusBadge";

type Props = {
  groupId: string;
  groupName: string;
  groupDescription: string;
  memberCount: number;
  maxMembers: number;
};

type View =
  | { name: "list" }
  | { name: "send"; promotorId?: string; draft?: PromotorDraft }
  | { name: "preview"; request: PromotorRequest };

const primaryButton =
  "rounded-[2px] bg-primary px-6 py-[13px] text-[15px] font-semibold leading-5 text-primary-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";

const linkButton =
  "text-left font-semibold text-primary underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-50";

function formatDate(value: string): string {
  return new Date(value).toLocaleDateString("pl-PL", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

async function confirmPromotorApi(requestId: string): Promise<void> {
  const response = await fetch(`/api/promotors/requests/${requestId}/confirm`, {
    method: "POST",
    credentials: "include",
  });

  if (!response.ok) {
    const payload = await response.json().catch(() => null);
    const errorMessage =
      typeof payload?.message === "string"
        ? payload.message
        : Array.isArray(payload?.message)
          ? payload.message.join(", ")
          : "Nie udało się potwierdzić wyboru promotora.";
    throw new Error(errorMessage);
  }
}

async function declinePromotorApi(
  requestId: string,
  message: string,
): Promise<void> {
  const response = await fetch(`/api/promotors/requests/${requestId}/reject`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message }),
  });

  if (!response.ok) {
    const payload = await response.json().catch(() => null);
    const errorMessage =
      typeof payload?.message === "string"
        ? payload.message
        : Array.isArray(payload?.message)
          ? payload.message.join(", ")
          : "Nie udało się odrzucić akceptacji promotora.";
    throw new Error(errorMessage);
  }
}

export default function PromotorApplications({
  groupId,
  groupName,
  groupDescription,
  memberCount,
  maxMembers,
}: Props) {
  const [view, setView] = useState<View>({ name: "list" });
  const [requests, setRequests] = useState<PromotorRequest[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [reloadKey, setReloadKey] = useState(0);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [decliningRequest, setDecliningRequest] = useState<PromotorRequest | null>(
    null,
  );
  const [declineReason, setDeclineReason] = useState("");
  const [declineError, setDeclineError] = useState<string | null>(null);
  const [submittingDecline, setSubmittingDecline] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const { drafts, saveDraft, removeDraft } = usePromotorDrafts(groupId);

  useEffect(() => {
    let active = true;

    fetchGroupRequests(groupId)
      .then((items) => {
        if (active) {
          setRequests(items);
          setStatus("ready");
        }
      })
      .catch(() => {
        if (active) setStatus("error");
      });

    return () => {
      active = false;
    };
  }, [groupId, reloadKey]);

  function reload() {
    setReloadKey((key) => key + 1);
  }

  function open(next: View) {
    setMessage(null);
    setCancelError(null);
    setDecliningRequest(null);
    setDeclineReason("");
    setDeclineError(null);
    setView(next);
  }

  async function handleCancel(requestId: string) {
    setCancellingId(requestId);
    setCancelError(null);
    setMessage(null);

    try {
      await cancelRequest(requestId);
      setMessage("Zgłoszenie zostało anulowane.");
    } catch {
      setCancelError("Nie udało się anulować zgłoszenia.");
    } finally {
      setCancellingId(null);
      reload();
    }
  }

  async function handleConfirm(request: PromotorRequest) {
    setConfirmingId(request.id);
    setCancelError(null);
    setMessage(null);

    try {
      await confirmPromotorApi(request.id);
      setMessage(
        `Wybrano promotora: ${request.promotorName}. Zgłoszenie zostało ostatecznie potwierdzone.`,
      );
      setDecliningRequest(null);
    } catch (cause) {
      setCancelError(
        cause instanceof Error
          ? cause.message
          : "Nie udało się potwierdzić wyboru promotora.",
      );
    } finally {
      setConfirmingId(null);
      reload();
    }
  }

  function startDecline(request: PromotorRequest) {
    setDecliningRequest(request);
    setDeclineReason("");
    setDeclineError(null);
    setCancelError(null);
    setMessage(null);
  }

  async function handleDeclineSubmit(event: FormEvent) {
    event.preventDefault();
    if (!decliningRequest) return;

    const trimmed = declineReason.trim();
    if (!trimmed) {
      setDeclineError("Podaj powód odrzucenia propozycji promotora.");
      return;
    }

    setSubmittingDecline(true);
    setDeclineError(null);
    setCancelError(null);

    try {
      await declinePromotorApi(decliningRequest.id, trimmed);
      setMessage("Odrzucono akceptację promotora.");
      setDecliningRequest(null);
      setDeclineReason("");
    } catch (cause) {
      setDeclineError(
        cause instanceof Error
          ? cause.message
          : "Nie udało się odrzucić akceptacji promotora.",
      );
    } finally {
      setSubmittingDecline(false);
      reload();
    }
  }

  const hasAccepted = requests.some((r) => r.status === "ACCEPTED");

  return (
    <div className="mx-auto w-full max-w-[1087px]">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-serif text-[32px] leading-[48px] lg:text-[40px]">
            Zgłoszenia do promotorów
          </h1>
          {/* TODO: add application deadline from backend */}
          <p className="mt-[10px] text-[15px] leading-[22px] text-muted">
            Grupa: {groupName} · skład {memberCount} / {maxMembers}
          </p>
        </div>
        {view.name !== "list" ? (
          <button type="button" onClick={() => open({ name: "list" })} className={linkButton}>
            Wróć do listy
          </button>
        ) : (
          status === "ready" &&
          !hasAccepted && (
            <button type="button" onClick={() => open({ name: "send" })} className={primaryButton}>
              Utwórz zgłoszenie
            </button>
          )
        )}
      </header>

      {view.name !== "list" ? (
        <ProposalCard
          key={view.name}
          groupId={groupId}
          groupName={groupName}
          groupDescription={groupDescription}
          requests={requests}
          preview={view.name === "preview" ? view.request : undefined}
          initialPromotorId={view.name === "send" ? view.promotorId : undefined}
          draft={view.name === "send" ? view.draft : undefined}
          onSaveDraft={(draft) => {
            const saved = saveDraft(draft);
            setView({ name: "list" });
            setMessage(
              saved
                ? "Szkic został zapisany w tej przeglądarce."
                : "Nie udało się zapisać szkicu w tej przeglądarce.",
            );
          }}
          onSent={() => {
            if (view.name === "send" && view.draft) removeDraft(view.draft.id);
            setView({ name: "list" });
            setMessage("Zgłoszenie zostało wysłane.");
            reload();
          }}
          onResend={(promotorId) => open({ name: "send", promotorId })}
        />
      ) : (
        <div className="mt-[26px] grid gap-8 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
          <section aria-labelledby="sent-title" className="min-w-0">
            <h2 id="sent-title" className="font-serif text-[26px] leading-8">
              Zgłoszenia grupy
            </h2>

            {message && (
              <p role="status" className="mt-2 text-sm font-medium text-primary">
                {message}
              </p>
            )}
            {cancelError && (
              <p role="alert" className="mt-2 text-sm text-danger">
                {cancelError}
              </p>
            )}
            {hasAccepted && (
              <p className="mt-2 text-sm">
                Promotor został przypisany, a grupa zablokowana. Tego wyboru nie można cofnąć.
              </p>
            )}

            {decliningRequest && (
              <form
                onSubmit={handleDeclineSubmit}
                className="mt-4 max-w-[640px] space-y-3 border border-border bg-surface p-4"
              >
                <label
                  htmlFor="decline-promotor-reason"
                  className="block text-sm font-medium"
                >
                  Powód odrzucenia akceptacji promotora ({decliningRequest.promotorName})
                </label>
                <textarea
                  id="decline-promotor-reason"
                  rows={3}
                  maxLength={1000}
                  value={declineReason}
                  onChange={(e) => {
                    setDeclineReason(e.target.value);
                    if (declineError) setDeclineError(null);
                  }}
                  className="w-full rounded-lg border border-field bg-white px-4 py-2 font-inter text-base text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                />
                {declineError && (
                  <p role="alert" className="text-sm text-danger">
                    {declineError}
                  </p>
                )}
                <div className="flex flex-wrap items-center gap-4">
                  <button
                    type="submit"
                    disabled={submittingDecline}
                    className="rounded-[2px] bg-primary px-5 py-[11px] text-[15px] font-semibold leading-5 text-primary-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-50"
                  >
                    {submittingDecline ? "Zapisywanie…" : "Potwierdź odrzucenie"}
                  </button>
                  <button
                    type="button"
                    disabled={submittingDecline}
                    onClick={() => {
                      setDecliningRequest(null);
                      setDeclineReason("");
                      setDeclineError(null);
                    }}
                    className={linkButton}
                  >
                    Anuluj
                  </button>
                </div>
              </form>
            )}

            {status === "loading" && (
              <p role="status" className="mt-4 text-muted">
                Pobieranie zgłoszeń…
              </p>
            )}

            {status === "error" && (
              <div role="alert" className="mt-4">
                <p className="text-sm text-danger">Nie udało się pobrać zgłoszeń.</p>
                <button
                  type="button"
                  onClick={() => {
                    setStatus("loading");
                    reload();
                  }}
                  className="mt-2 text-sm underline"
                >
                  Spróbuj ponownie
                </button>
              </div>
            )}

            {status === "ready" && requests.length === 0 && drafts.length === 0 && (
              <p className="mt-4 text-muted">Nie wysłano jeszcze żadnych zgłoszeń.</p>
            )}

            {status === "ready" && requests.length + drafts.length > 0 && (
              <div className="mt-1 overflow-x-auto">
                <table className="w-full min-w-[664px] table-fixed text-left text-[13px] leading-[19px]">
                  <thead className="bg-alt text-xs leading-[18px]">
                    <tr>
                      <th scope="col" className="w-36 px-[10px] py-[13px] font-medium">
                        Promotor
                      </th>
                      <th scope="col" className="w-24 px-[10px] font-medium">
                        Wysłano
                      </th>
                      <th scope="col" className="w-36 px-[10px] font-medium">
                        Status
                      </th>
                      <th scope="col" className="px-[10px] font-medium">
                        Uwagi promotora
                      </th>
                      <th scope="col" className="w-44 px-[10px] font-medium">
                        Akcja
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {drafts.map((draft) => (
                      <tr key={draft.id} className="border-b border-border align-top">
                        <td className="px-[10px] py-[19px]">
                          <span className="font-medium">
                            {draft.promotorName || "Nie wybrano"}
                          </span>
                          <span className="block break-words text-muted">
                            {draft.topic}
                          </span>
                        </td>
                        <td className="px-[10px] py-[19px]">—</td>
                        <td className="px-[10px] py-[17px]">
                          <span className="inline-block border border-dashed border-foreground px-2 py-[3px] font-medium leading-[17px]">
                            Szkic
                          </span>
                        </td>
                        <td className="px-[10px] py-[19px]">—</td>
                        <td className="px-[10px] py-[19px]">
                          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                            {!hasAccepted && (
                              <button
                                type="button"
                                onClick={() => open({ name: "send", draft })}
                                aria-label={`Edytuj lub wyślij szkic: ${draft.topic}`}
                                className={linkButton}
                              >
                                Edytuj / wyślij
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => removeDraft(draft.id)}
                              aria-label={`Usuń szkic: ${draft.topic}`}
                              className={linkButton}
                            >
                              Usuń
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                    {requests.map((request) => (
                      <tr key={request.id} className="border-b border-border align-top">
                        <td className="px-[10px] py-[19px]">
                          <button
                            type="button"
                            onClick={() => open({ name: "preview", request })}
                            aria-label={`Podgląd zgłoszenia: ${request.promotorName}`}
                            className="text-left font-medium underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-primary"
                          >
                            {request.promotorName}
                          </button>
                        </td>
                        <td className="px-[10px] py-[19px] text-xs leading-[19px]">
                          {formatDate(request.createdAt)}
                        </td>
                        <td className="px-[10px] py-[17px]">
                          <RequestStatusBadge status={request.status} />
                        </td>
                        <td className="whitespace-pre-wrap break-words px-[10px] py-[19px]">
                          {request.message?.trim() || "—"}
                        </td>
                        <td className="px-[10px] py-[19px]">
                          {request.status === "PENDING" && (
                            <button
                              type="button"
                              onClick={() => void handleCancel(request.id)}
                              disabled={cancellingId === request.id}
                              aria-label={`Anuluj zgłoszenie: ${request.promotorName}`}
                              className={linkButton}
                            >
                              {cancellingId === request.id ? "Anulowanie…" : "Anuluj"}
                            </button>
                          )}
                          {request.status === "ACCEPTED_BY_PROMOTOR" && !hasAccepted && (
                            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                              <button
                                type="button"
                                onClick={() => void handleConfirm(request)}
                                disabled={confirmingId === request.id}
                                aria-label={`Potwierdź promotora: ${request.promotorName}`}
                                className={linkButton}
                              >
                                {confirmingId === request.id
                                  ? "Potwierdzanie…"
                                  : "Potwierdź"}
                              </button>
                              <button
                                type="button"
                                onClick={() => startDecline(request)}
                                disabled={confirmingId === request.id}
                                aria-label={`Odrzuć akceptację promotora: ${request.promotorName}`}
                                className={linkButton}
                              >
                                Odrzuć
                              </button>
                            </div>
                          )}
                          {request.status === "REJECTED" && !hasAccepted && (
                            <button
                              type="button"
                              onClick={() =>
                                open({ name: "send", promotorId: request.promotorId })
                              }
                              className={linkButton}
                            >
                              Wyślij ponownie
                            </button>
                          )}
                          {(request.status === "ACCEPTED" ||
                            (request.status === "ACCEPTED_BY_PROMOTOR" && hasAccepted) ||
                            (request.status === "REJECTED" && hasAccepted)) &&
                            "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <aside aria-labelledby="how-title" className="bg-alt p-6 lg:mt-[34px]">
            <h2 id="how-title" className="max-w-[12ch] font-serif text-[28px] leading-[30px]">
              Jak działają zgłoszenia?
            </h2>
            <p className="mt-4 border-b border-foreground pb-4 text-[15px] leading-[22px]">
              Grupa może mieć aktywne zgłoszenia do różnych promotorów naraz, ale
              tylko jedno do tego samego promotora.
            </p>
            <p className="border-b border-foreground py-4 text-[15px] leading-[22px]">
              Akceptacja zgłoszenia przez promotora od razu przypisuje go do
              grupy i blokuje grupę. Pozostałe aktywne zgłoszenia są zamykane.
            </p>
          </aside>
        </div>
      )}
    </div>
  );
}
