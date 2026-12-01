"use client";

import { useCallback, useEffect, useState } from "react";

type RequestStatus = "PENDING" | "ACCEPTED" | "REJECTED";

type PromotorRequestItem = {
  id: string;
  groupId: string;
  groupName: string;
  promotorId: string;
  promotorName: string;
  promotorEmail: string | null;
  status: RequestStatus;
  createdAt: string;
};

const STATUS_LABELS: Record<RequestStatus, string> = {
  PENDING: "Oczekujące",
  ACCEPTED: "Zaakceptowane",
  REJECTED: "Odrzucone",
};

export default function PromotorRequestsInbox() {
  const [requests, setRequests] = useState<PromotorRequestItem[]>([]);
  const [onlyPending, setOnlyPending] = useState(true);
  const [loading, setLoading] = useState(true);
  const [actingId, setActingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  const loadRequests = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const query = onlyPending ? "?status=PENDING" : "";
      const res = await fetch(`/api/promotors/requests${query}`, {
        credentials: "include",
      });

      if (!res.ok) {
        throw new Error("Nie udało się pobrać zgłoszeń do promotora.");
      }

      const data: PromotorRequestItem[] = await res.json();
      setRequests(data);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Nie udało się pobrać zgłoszeń do promotora.",
      );
    } finally {
      setLoading(false);
    }
  }, [onlyPending]);

  useEffect(() => {
    void loadRequests();
  }, [loadRequests]);

  async function handleDecision(requestId: string, action: "accept" | "reject") {
    setActingId(requestId);
    setError(null);
    setInfoMessage(null);

    try {
      const res = await fetch(`/api/promotors/requests/${requestId}/${action}`, {
        method: "POST",
        credentials: "include",
      });

      const data = await res.json().catch(() => null);

      if (!res.ok) {
        throw new Error(
          data?.message ?? "Nie udało się zapisać decyzji promotora.",
        );
      }

      if (action === "accept") {
        setInfoMessage("Zgłoszenie zostało zaakceptowane.");
      } else {
        setInfoMessage(
          "Zgłoszenie zostało odrzucone. Grupa może wysłać nowe zgłoszenie.",
        );
      }

      await loadRequests();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Nie udało się zapisać decyzji promotora.",
      );
    } finally {
      setActingId(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-serif text-2xl">Zgłoszenia grup do promotora</h2>
        <button
          type="button"
          onClick={() => setOnlyPending((prev) => !prev)}
          className="min-h-10 border border-foreground px-3.5 py-2 text-xs font-semibold"
        >
          {onlyPending ? "Pokaż wszystkie" : "Tylko oczekujące"}
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="max-w-[60ch] border-l-2 border-danger py-2 pl-4 text-sm text-danger"
        >
          {error}
        </div>
      )}

      {infoMessage && (
        <p className="text-sm font-medium text-primary">{infoMessage}</p>
      )}

      {loading ? (
        <p className="text-sm text-muted">Ładowanie zgłoszeń…</p>
      ) : requests.length === 0 ? (
        <p className="text-sm text-muted">
          {onlyPending
            ? "Brak oczekujących zgłoszeń grup."
            : "Brak zgłoszeń przypisanych do promotora."}
        </p>
      ) : (
        <ul className="divide-y divide-foreground/15 border-t border-b border-foreground/15">
          {requests.map((req) => (
            <li
              key={req.id}
              className="flex flex-wrap items-center justify-between gap-4 py-4 text-sm"
            >
              <div>
                <p className="font-medium">
                  {req.groupName || `Grupa ${req.groupId}`}
                </p>
                <p className="text-xs text-muted">
                  Wysłano: {new Date(req.createdAt).toLocaleString("pl-PL")}
                </p>
                {req.status === "REJECTED" && (
                  <p className="mt-1 text-xs text-muted">
                    Zgłoszenie odrzucone — grupa może wysłać nowe zgłoszenie.
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="border border-foreground/30 px-2.5 py-1 text-xs font-semibold">
                  {STATUS_LABELS[req.status]}
                </span>

                {req.status === "PENDING" && (
                  <>
                    <button
                      type="button"
                      disabled={actingId === req.id}
                      onClick={() => void handleDecision(req.id, "accept")}
                      className="min-h-10 rounded-[2px] bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground disabled:opacity-50"
                    >
                      {actingId === req.id ? "Zapisywanie…" : "Zaakceptuj"}
                    </button>
                    <button
                      type="button"
                      disabled={actingId === req.id}
                      onClick={() => void handleDecision(req.id, "reject")}
                      className="min-h-10 rounded-[2px] border border-danger px-4 py-2 text-xs font-semibold text-danger disabled:opacity-50"
                    >
                      {actingId === req.id ? "Zapisywanie…" : "Odrzuć"}
                    </button>
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
