"use client";

import { FormEvent, Fragment, useEffect, useState } from "react";
import {
  fetchReceivedRequests,
  PromotorRequest,
} from "../../lib/promotors-client";
import PromotorGroupPreview from "./PromotorGroupPreview";
import RequestStatusBadge from "./RequestStatusBadge";

type Action = "accept" | "reject";

const linkButton =
  "font-semibold text-primary underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-50";

async function sendDecisionApi(
  requestId: string,
  action: Action,
  message?: string,
): Promise<void> {
  const endpoint =
    action === "accept"
      ? `/api/promotors/requests/${requestId}/accept`
      : `/api/promotors/requests/${requestId}/reject`;

  const shouldSendBody = action === "reject" || Boolean(message);

  const response = await fetch(endpoint, {
    method: "POST",
    credentials: "include",
    ...(shouldSendBody
      ? {
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ message }),
        }
      : {}),
  });

  if (!response.ok) {
    const payload = await response.json().catch(() => null);
    const errorMessage =
      typeof payload?.message === "string"
        ? payload.message
        : Array.isArray(payload?.message)
          ? payload.message.join(", ")
          : "Nie udało się zapisać decyzji.";
    throw new Error(errorMessage);
  }
}

export default function PromotorRequestsInbox() {
  const [requests, setRequests] = useState<PromotorRequest[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [reloadKey, setReloadKey] = useState(0);
  const [onlyPending, setOnlyPending] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [deciding, setDeciding] = useState<{
    request: PromotorRequest;
    action: Action;
  } | null>(null);
  const [note, setNote] = useState("");
  const [noteError, setNoteError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    fetchReceivedRequests()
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
  }, [reloadKey]);

  function openDecision(request: PromotorRequest, action: Action) {
    setDeciding({ request, action });
    setNote("");
    setNoteError(null);
    setMessage(null);
    setActionError(null);
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!deciding) return;

    const text = note.trim();

    if (deciding.action === "reject" && !text) {
      setNoteError("Podaj uzasadnienie odrzucenia.");
      return;
    }

    setSaving(true);
    setNoteError(null);
    setActionError(null);

    try {
      await sendDecisionApi(
        deciding.request.id,
        deciding.action,
        text || undefined,
      );
      setMessage(
        deciding.action === "accept"
          ? "Zgłoszenie zostało zaakceptowane przez promotora; oczekuje na potwierdzenie grupy."
          : "Zgłoszenie zostało odrzucone.",
      );
      setDeciding(null);
      setNote("");
    } catch (cause) {
      setActionError(
        cause instanceof Error ? cause.message : "Nie udało się zapisać decyzji.",
      );
    } finally {
      setSaving(false);
      setReloadKey((key) => key + 1);
    }
  }

  const visible = onlyPending
    ? requests.filter((r) => r.status === "PENDING")
    : requests;

  return (
    <section aria-labelledby="received-title">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="received-title" className="font-serif text-[26px] leading-8">
          Otrzymane zgłoszenia
        </h2>
        <label className="flex min-h-10 items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={onlyPending}
            onChange={(e) => setOnlyPending(e.target.checked)}
          />
          Tylko oczekujące
        </label>
      </div>

      {message && (
        <p role="status" className="mt-2 text-sm font-medium text-primary">
          {message}
        </p>
      )}
      {actionError && (
        <p role="alert" className="mt-2 text-sm text-danger">
          {actionError}
        </p>
      )}

      {status === "loading" && (
        <p role="status" className="mt-4 text-muted">
          Ładowanie zgłoszeń…
        </p>
      )}

      {status === "error" && (
        <div role="alert" className="mt-4">
          <p className="text-sm text-danger">Nie udało się pobrać zgłoszeń.</p>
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

      {status === "ready" && visible.length === 0 && (
        <p className="mt-4 text-muted">Brak zgłoszeń.</p>
      )}

      {status === "ready" && visible.length > 0 && (
        <div className="mt-1 overflow-x-auto">
          <table className="w-full min-w-[648px] table-fixed text-left text-[13px] leading-[19px]">
            <thead className="bg-alt text-xs leading-[18px]">
              <tr>
                <th scope="col" className="px-[10px] py-[13px] font-medium">
                  Grupa
                </th>
                <th scope="col" className="w-24 px-[10px] font-medium">
                  Otrzymano
                </th>
                <th scope="col" className="w-36 px-[10px] font-medium">
                  Status
                </th>
                <th scope="col" className="px-[10px] font-medium">
                  Przesłane uwagi
                </th>
                <th scope="col" className="w-40 px-[10px] font-medium">
                  Akcja
                </th>
              </tr>
            </thead>
            <tbody>
              {visible.map((request) => (
                <Fragment key={request.id}>
                  <tr className="border-b border-border align-top">
                    <td className="break-words px-[10px] py-[19px]">
                      <button
                        type="button"
                        aria-expanded={openId === request.id}
                        onClick={() =>
                          setOpenId((id) => (id === request.id ? null : request.id))
                        }
                        className={`text-left ${linkButton}`}
                      >
                        {request.groupName}
                      </button>
                    </td>
                    <td className="px-[10px] py-[19px] text-xs leading-[19px]">
                      {new Date(request.createdAt).toLocaleDateString("pl-PL", {
                        day: "2-digit",
                        month: "2-digit",
                        year: "numeric",
                      })}
                    </td>
                    <td className="px-[10px] py-[17px]">
                      <RequestStatusBadge status={request.status} />
                    </td>
                    <td className="whitespace-pre-wrap break-words px-[10px] py-[19px]">
                      {request.message?.trim() || "—"}
                    </td>
                    <td className="px-[10px] py-[19px]">
                      {request.status === "PENDING" ? (
                        <div className="flex flex-wrap gap-x-4 gap-y-2">
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => openDecision(request, "accept")}
                            aria-label={`Akceptuj: ${request.groupName}`}
                            className={linkButton}
                          >
                            Akceptuj
                          </button>
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => openDecision(request, "reject")}
                            aria-label={`Odrzuć: ${request.groupName}`}
                            className={linkButton}
                          >
                            Odrzuć
                          </button>
                        </div>
                      ) : (
                        "—"
                      )}
                    </td>
                  </tr>
                  {deciding?.request.id === request.id && (
                    <tr className="border-b border-border bg-surface">
                      <td colSpan={5} className="px-[10px] py-4">
                        <form onSubmit={handleSubmit} className="max-w-[640px] space-y-3">
                          <label
                            htmlFor={`note-${request.id}`}
                            className="block text-sm font-medium"
                          >
                            {deciding.action === "accept"
                              ? "Uwagi dla grupy (opcjonalnie)"
                              : "Uzasadnienie odrzucenia (wymagane)"}
                          </label>
                          {deciding.action === "accept" && (
                            <p className="text-sm">
                              Po akceptacji zgłoszenie przejdzie do statusu zaakceptowane przez promotora i będzie wymagało potwierdzenia przez grupę.
                            </p>
                          )}
                          <textarea
                            id={`note-${request.id}`}
                            rows={3}
                            maxLength={1000}
                            value={note}
                            onChange={(e) => {
                              setNote(e.target.value);
                              if (noteError) setNoteError(null);
                            }}
                            className="w-full rounded-lg border border-field bg-white px-4 py-2 font-inter text-base text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                          />
                          {noteError && (
                            <p role="alert" className="text-sm text-danger">
                              {noteError}
                            </p>
                          )}
                          <div className="flex flex-wrap items-center gap-4">
                            <button
                              type="submit"
                              disabled={saving}
                              className="rounded-[2px] bg-primary px-5 py-[11px] text-[15px] font-semibold leading-5 text-primary-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-50"
                            >
                              {saving
                                ? "Zapisywanie…"
                                : deciding.action === "accept"
                                  ? "Potwierdź akceptację"
                                  : "Potwierdź odrzucenie"}
                            </button>
                            <button
                              type="button"
                              disabled={saving}
                              onClick={() => {
                                setDeciding(null);
                                setNoteError(null);
                              }}
                              className={linkButton}
                            >
                              Anuluj
                            </button>
                          </div>
                        </form>
                      </td>
                    </tr>
                  )}
                  {openId === request.id && (
                    <tr className="border-b border-border bg-surface">
                      <td colSpan={5} className="px-[10px] py-4">
                        <PromotorGroupPreview
                          groupId={request.groupId}
                          groupName={request.groupName}
                          accepted={request.status === "ACCEPTED"}
                        />
                      </td>
                    </tr>
                  )}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
