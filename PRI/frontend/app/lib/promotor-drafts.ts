"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";

export type PromotorDraft = {
  id: string;
  topic: string;
  promotorId: string;
  promotorName: string;
};

// TODO: move drafts to the backend; for now they live only in this browser.
const changeEvent = "promotor-drafts-change";

function storageKey(groupId: string): string {
  return `pri:promotor-drafts:${groupId}`;
}

function read(groupId: string): string {
  try {
    return window.localStorage.getItem(storageKey(groupId)) ?? "[]";
  } catch {
    return "[]";
  }
}

function parse(raw: string): PromotorDraft[] {
  try {
    const value: unknown = JSON.parse(raw);
    return Array.isArray(value) ? (value as PromotorDraft[]) : [];
  } catch {
    return [];
  }
}

function write(groupId: string, drafts: PromotorDraft[]): boolean {
  try {
    window.localStorage.setItem(storageKey(groupId), JSON.stringify(drafts));
    window.dispatchEvent(new Event(changeEvent));
    return true;
  } catch {
    return false;
  }
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener(changeEvent, onChange);
  window.addEventListener("storage", onChange);

  return () => {
    window.removeEventListener(changeEvent, onChange);
    window.removeEventListener("storage", onChange);
  };
}

export function usePromotorDrafts(groupId: string) {
  const raw = useSyncExternalStore(
    subscribe,
    () => read(groupId),
    () => "[]",
  );
  const drafts = useMemo(() => parse(raw), [raw]);

  const saveDraft = useCallback(
    (draft: PromotorDraft) => {
      const current = parse(read(groupId));
      const exists = current.some((d) => d.id === draft.id);

      return write(
        groupId,
        exists
          ? current.map((d) => (d.id === draft.id ? draft : d))
          : [draft, ...current],
      );
    },
    [groupId],
  );

  const removeDraft = useCallback(
    (id: string) => {
      write(
        groupId,
        parse(read(groupId)).filter((d) => d.id !== id),
      );
    },
    [groupId],
  );

  return { drafts, saveDraft, removeDraft };
}
