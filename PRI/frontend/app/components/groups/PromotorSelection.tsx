"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";

type PromotorItem = {
  id: string;
  usosId?: string;
  firstName: string;
  lastName: string;
  email: string | null;
};

type RequestStatus = "PENDING" | "ACCEPTED" | "REJECTED";

type PromotorRequestItem = {
  id: string;
  groupId: string;
  promotorId: string;
  promotorName: string;
  promotorEmail: string | null;
  status: RequestStatus;
  createdAt: string;
};

type PromotorSelectionProps = {
  groupId: string;
  isLeader: boolean;
  onSent?: () => void;
  onChanged?: () => void;
};

const STATUS_LABELS: Record<RequestStatus, string> = {
  PENDING: "Oczekujące",
  ACCEPTED: "Zaakceptowane",
  REJECTED: "Odrzucone",
};

export default function PromotorSelection({
  groupId,
  isLeader,
  onSent,
  onChanged,
}: PromotorSelectionProps) {
  const [promotors, setPromotors] = useState<PromotorItem[]>([]);
  const [requests, setRequests] = useState<PromotorRequestItem[]>([]);
  const [selectedPromotorId, setSelectedPromotorId] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const [promotorsRes, requestsRes] = await Promise.all([
        fetch("/api/promotors", { credentials: "include" }),
        fetch(`/api/promotors/groups/${groupId}/requests`, {
          credentials: "include",
        }),
      ]);

      if (!promotorsRes.ok) {
        throw new Error("Nie udało się pobrać listy promotorów.");
      }
      if (!requestsRes.ok) {
        throw new Error("Nie udało się pobrać zgłoszeń grupy.");
      }

      const promotorsData: PromotorItem[] = await promotorsRes.json();
      const requestsData: PromotorRequestItem[] = await requestsRes.json();

      setPromotors(promotorsData);
      setRequests(requestsData);

      setSelectedPromotorId((prev) => {
        if (prev && promotorsData.some((p) => p.id === prev)) {
          return prev;
        }
        return promotorsData[0]?.id ?? "";
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Nie udało się pobrać danych promotorów.",
      );
    } finally {
      setLoading(false);
    }
  }, [groupId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const activePending = requests.find((r) => r.status === "PENDING");
  const acceptedRequest = requests.find((r) => r.status === "ACCEPTED");
  const hasBlockingRequest = Boolean(activePending || acceptedRequest);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!selectedPromotorId || hasBlockingRequest) return;

    setSubmitting(true);
    setError(null);
    setSuccessMessage(null);

    try {
      const res = await fetch(`/api/promotors/groups/${groupId}/requests`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ promotorId: selectedPromotorId }),
      });

      const data = await res.json().catch(() => null);

      if (!res.ok) {
        throw new Error(
          data?.message ?? "Nie udało się wysłać zgłoszenia do promotora.",
        );
      }

      setSuccessMessage("Zgłoszenie do promotora zostało wysłane.");
      await loadData();
      onSent?.();
      onChanged?.();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Nie udało się wysłać zgłoszenia do promotora.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCancel(requestId: string) {
    setCancellingId(requestId);
    setError(null);
    setSuccessMessage(null);

    try {
      const res = await fetch(`/api/promotors/requests/${requestId}/cancel`, {
        method: "POST",
        credentials: "include",
      });

      const data = await res.json().catch(() => null);

      if (!res.ok) {
        throw new Error(
          data?.message ?? "Nie udało się anulować zgłoszenia do promotora.",
        );
      }

      setSuccessMessage("Zgłoszenie do promotora zostało anulowane i usunięte.");
      await loadData();
      onChanged?.();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Nie udało się anulować zgłoszenia do promotora.",
      );
    } finally {
      setCancellingId(null);
    }
  }

  if (loading) {
    return <p className="mt-4 text-sm text-muted">Ładowanie promotorów…</p>;
  }

  return (
    <div className="mt-4 space-y-6">
      {error && (
        <div
          role="alert"
          className="max-w-[60ch] border-l-2 border-danger py-2 pl-4 text-sm text-danger"
        >
          {error}
        </div>
      )}

      {successMessage && (
        <p className="text-sm font-medium text-primary">{successMessage}</p>
      )}

      {isLeader ? (
        hasBlockingRequest ? (
          <div className="border border-foreground/20 p-4 text-sm">
            {activePending ? (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p>
                  Grupa ma już aktywne zgłoszenie (<strong>Oczekujące</strong>) do:{" "}
                  <strong>{activePending.promotorName}</strong>. Możesz je
                  anulować, aby wysłać nowe zgłoszenie.
                </p>
                <button
                  type="button"
                  onClick={() => void handleCancel(activePending.id)}
                  disabled={cancellingId === activePending.id}
                  className="min-h-10 rounded-[2px] border border-danger px-4 py-2 text-xs font-semibold text-danger disabled:opacity-50"
                >
                  {cancellingId === activePending.id
                    ? "Anulowanie…"
                    : "Anuluj zgłoszenie"}
                </button>
              </div>
            ) : (
              <p>
                Grupa ma już zaakceptowanego promotora:{" "}
                <strong>{acceptedRequest?.promotorName}</strong>.
              </p>
            )}
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-wrap items-end gap-3">
            <label className="flex flex-col gap-1 text-sm">
              <span className="text-muted">Wybierz promotora</span>
              <select
                value={selectedPromotorId}
                onChange={(e) => setSelectedPromotorId(e.target.value)}
                disabled={submitting || promotors.length === 0}
                className="min-h-11 border border-foreground bg-background px-3 py-2 text-sm"
              >
                {promotors.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.firstName} {p.lastName}
                    {p.email ? ` (${p.email})` : ""}
                  </option>
                ))}
              </select>
            </label>

            <button
              type="submit"
              disabled={submitting || !selectedPromotorId || promotors.length === 0}
              className="min-h-11 rounded-[2px] bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-50"
            >
              {submitting ? "Wysyłanie…" : "Wyślij zgłoszenie"}
            </button>
          </form>
        )
      ) : (
        <p className="text-sm text-muted">
          Zgłoszenie do promotora może wysłać tylko lider grupy.
        </p>
      )}

      <div>
        <h3 className="font-serif text-lg">Zgłoszenia grupy</h3>
        {requests.length === 0 ? (
          <p className="mt-2 text-sm text-muted">
            Brak aktywnych zgłoszeń do promotorów.
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-foreground/15 border-t border-b border-foreground/15">
            {requests.map((req) => (
              <li
                key={req.id}
                className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"
              >
                <div>
                  <p className="font-medium">{req.promotorName}</p>
                  {req.promotorEmail && (
                    <p className="text-xs text-muted">{req.promotorEmail}</p>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <span className="border border-foreground/30 px-2.5 py-1 text-xs font-semibold">
                    {STATUS_LABELS[req.status]}
                  </span>
                  {isLeader && req.status === "PENDING" && (
                    <button
                      type="button"
                      onClick={() => void handleCancel(req.id)}
                      disabled={cancellingId === req.id}
                      className="border border-danger px-2.5 py-1 text-xs font-semibold text-danger disabled:opacity-50"
                    >
                      {cancellingId === req.id ? "Anulowanie…" : "Anuluj"}
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
