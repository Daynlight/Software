"use client";

import { FormEvent, ReactNode, useEffect, useState } from "react";
import { getGroupMembers } from "../../lib/groups-client";
import { PromotorDraft } from "../../lib/promotor-drafts";
import {
  fetchPromotors,
  Promotor,
  PromotorRequest,
  sendRequest,
} from "../../lib/promotors-client";
import RequestStatusBadge from "./RequestStatusBadge";
import RoleBadge from "./RoleBadge";

type Props = {
  groupId: string;
  groupName: string;
  groupDescription: string;
  requests: PromotorRequest[];
  /** When set, the card shows a read-only preview of this request. */
  preview?: PromotorRequest;
  initialPromotorId?: string;
  /** Draft being edited, if any. */
  draft?: PromotorDraft;
  onSaveDraft: (draft: PromotorDraft) => void;
  onSent: () => void;
  onResend: (promotorId: string) => void;
};

const inputClass =
  "w-full rounded-lg border border-field bg-placeholder px-4 py-2 font-inter text-base text-foreground";

const editableClass =
  "w-full rounded-lg border border-field bg-white px-4 py-2 font-inter text-base text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";

const buttonClass =
  "w-full max-w-[446px] rounded-[2px] bg-primary px-6 py-[13px] text-[15px] font-semibold leading-5 text-primary-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-50";

const secondaryButtonClass =
  "w-full max-w-[446px] rounded-[2px] border border-primary px-6 py-[13px] text-[15px] font-semibold leading-5 text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-50";

function Row({
  label,
  htmlFor,
  children,
}: {
  label: string;
  htmlFor?: string;
  children: ReactNode;
}) {
  const labelClass = "font-serif text-xl leading-10";

  return (
    <div className="grid gap-1 sm:grid-cols-[186px_minmax(0,1fr)] sm:gap-4">
      {htmlFor ? (
        <label htmlFor={htmlFor} className={labelClass}>
          {label}
        </label>
      ) : (
        <span className={labelClass}>{label}</span>
      )}
      <div>{children}</div>
    </div>
  );
}

export default function ProposalCard({
  groupId,
  groupName,
  groupDescription,
  requests,
  preview,
  initialPromotorId = "",
  draft,
  onSaveDraft,
  onSent,
  onResend,
}: Props) {
  const [members, setMembers] = useState("Pobieranie składu…");
  const [promotors, setPromotors] = useState<Promotor[] | null>(null);
  const [selectedId, setSelectedId] = useState(
    draft?.promotorId || initialPromotorId,
  );
  const [topic, setTopic] = useState(draft?.topic ?? "");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isPreview = Boolean(preview);

  useEffect(() => {
    let active = true;

    getGroupMembers(groupId)
      .then((items) => {
        if (active) {
          setMembers(
            items
              .filter((m) => String(m.role) !== "PROMOTOR")
              .map((m) => `${m.user.firstName} ${m.user.lastName}`)
              .join(", "),
          );
        }
      })
      .catch(() => {
        if (active) setMembers("Nie udało się pobrać składu.");
      });

    return () => {
      active = false;
    };
  }, [groupId]);

  useEffect(() => {
    if (isPreview) return;
    let active = true;

    fetchPromotors()
      .then((items) => {
        if (active) setPromotors(items);
      })
      .catch(() => {
        if (active) {
          setPromotors([]);
          setError("Nie udało się pobrać listy promotorów.");
        }
      });

    return () => {
      active = false;
    };
  }, [isPreview]);

  const hasAccepted = requests.some((r) => r.status === "ACCEPTED");
  const pendingIds = new Set(
    requests.filter((r) => r.status === "PENDING").map((r) => r.promotorId),
  );

  const hasTopic = topic.trim().length > 0;

  function handleSaveDraft() {
    const promotor = promotors?.find((p) => p.id === selectedId);

    onSaveDraft({
      id: draft?.id ?? String(Date.now()),
      topic: topic.trim(),
      promotorId: promotor?.id ?? "",
      promotorName: promotor ? `${promotor.firstName} ${promotor.lastName}` : "",
    });
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setSending(true);
    setError(null);

    try {
      await sendRequest(groupId, selectedId);
      onSent();
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Nie udało się wysłać zgłoszenia.",
      );
    } finally {
      setSending(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      aria-labelledby="proposal-title"
      className="mt-6 space-y-4 rounded-[20px] border border-border bg-surface p-5 sm:p-8 lg:px-[71px]"
    >
      <h2 id="proposal-title" className="font-inter text-[22px] font-semibold leading-[27px]">
        {isPreview ? "Podgląd zgłoszenia" : "Wyślij zgłoszenie do promotora"}
      </h2>

      <Row label="Nazwa grupy" htmlFor="proposal-group">
        <input id="proposal-group" readOnly value={groupName} className={inputClass} />
      </Row>
      {!preview && (
        // TODO: send the topic to the backend once the request stores it
        <Row label="Temat" htmlFor="proposal-topic">
          <input
            id="proposal-topic"
            value={topic}
            maxLength={150}
            placeholder="Proponowany tytuł projektu inżynierskiego"
            onChange={(e) => setTopic(e.target.value)}
            className={editableClass}
          />
        </Row>
      )}
      <Row label="Członkowie grupy" htmlFor="proposal-members">
        <input id="proposal-members" readOnly value={members} className={inputClass} />
      </Row>
      <Row label="Umiejętności" htmlFor="proposal-skills">
        {/* TODO: enable when backend stores skills */}
        <input
          id="proposal-skills"
          disabled
          placeholder="Pole będzie dostępne wkrótce"
          className={inputClass}
        />
      </Row>
      <Row label="Opis" htmlFor="proposal-description">
        <textarea
          id="proposal-description"
          readOnly
          rows={3}
          value={groupDescription}
          className={inputClass}
        />
      </Row>

      {preview ? (
        <>
          <Row label="Promotor">
            <div className="flex min-h-10 flex-wrap items-center gap-3">
              <span className="font-medium">{preview.promotorName}</span>
              <RoleBadge label="Promotor" />
              <RequestStatusBadge status={preview.status} />
            </div>
          </Row>
          {preview.message?.trim() && (
            <Row label="Uwagi promotora">
              <p className="min-h-10 whitespace-pre-wrap py-2">{preview.message}</p>
            </Row>
          )}
          {preview.status === "REJECTED" && !hasAccepted && (
            <div className="flex justify-center pt-2">
              <button
                type="button"
                onClick={() => onResend(preview.promotorId)}
                className={buttonClass}
              >
                Wyślij zgłoszenie ponownie
              </button>
            </div>
          )}
        </>
      ) : (
        <>
          <Row label="Promotor" htmlFor="proposal-promotor">
            {promotors === null ? (
              <p role="status" className="leading-10 text-muted">
                Ładowanie promotorów…
              </p>
            ) : promotors.length === 0 ? (
              !error && <p className="leading-10">Brak dostępnych promotorów.</p>
            ) : (
              <div className="flex flex-wrap items-center gap-3">
                <select
                  id="proposal-promotor"
                  value={selectedId}
                  disabled={sending}
                  onChange={(e) => setSelectedId(e.target.value)}
                  className={`${editableClass} min-w-0 flex-1`}
                >
                  <option value="">Wybierz promotora</option>
                  {promotors.map((p) => (
                    <option key={p.id} value={p.id} disabled={pendingIds.has(p.id)}>
                      {p.firstName} {p.lastName}
                      {p.email ? ` (${p.email})` : ""}
                      {pendingIds.has(p.id) ? " – zgłoszenie oczekuje" : ""}
                    </option>
                  ))}
                </select>
                {/* A native option cannot hold a badge, so it sits next to the list. */}
                {selectedId && <RoleBadge label="Promotor" />}
              </div>
            )}
          </Row>

          <p className="text-sm text-muted">
            Nazwa i opis pochodzą z danych grupy (zmienisz je w zakładce „Moja grupa”).
            Temat nie jest jeszcze przekazywany promotorowi, a szkic zapisuje się tylko
            w tej przeglądarce.
          </p>

          {error && (
            <p role="alert" className="text-sm text-danger">
              {error}
            </p>
          )}

          <div className="flex flex-col items-center gap-3 pt-2 sm:flex-row sm:justify-center">
            <button
              type="button"
              onClick={handleSaveDraft}
              disabled={sending || !hasTopic}
              className={secondaryButtonClass}
            >
              Utwórz zgłoszenie
            </button>
            <button
              type="submit"
              disabled={
                sending ||
                !hasTopic ||
                !selectedId ||
                pendingIds.has(selectedId) ||
                hasAccepted
              }
              className={buttonClass}
            >
              {sending ? "Wysyłanie…" : "Wyślij zgłoszenie"}
            </button>
          </div>
        </>
      )}
    </form>
  );
}
