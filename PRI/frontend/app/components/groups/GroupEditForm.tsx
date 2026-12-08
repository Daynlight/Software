"use client";

import { useEffect, useRef, useState } from "react";
import { GroupSummary, updateGroup } from "../../lib/groups-client";
import {
  GroupFieldErrors,
  validateGroupFields,
} from "../../lib/group-validation";

const field =
  "w-full rounded-[2px] border border-field bg-white px-4 py-3 text-base leading-6 text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";
const label = "mb-1 block text-sm font-medium leading-6";

type ExtendedGroupFieldErrors = GroupFieldErrors & {
  maxMembers?: string;
};

export default function GroupEditForm({
  group,
  onCancel,
  onUpdated,
}: {
  group: GroupSummary;
  onCancel: () => void;
  onUpdated: (group: GroupSummary) => void;
}) {
  const academicMin = group.academicMinMembers;
  const academicMax = group.academicMaxMembers;
  const minAllowedCap = Math.max(1, academicMin, group.memberCount);

  const [name, setName] = useState(group.name);
  const [description, setDescription] = useState(group.description);
  const [maxMembers, setMaxMembers] = useState<string>(
    String(group.maxMembers),
  );
  const [errors, setErrors] = useState<ExtendedGroupFieldErrors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const nameRef = useRef<HTMLInputElement>(null);
  const descriptionRef = useRef<HTMLTextAreaElement>(null);
  const maxMembersRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setName(group.name);
    setDescription(group.description);
    setMaxMembers(String(group.maxMembers));
    setErrors({});
    setServerError(null);
  }, [group]);

  function validateCap(rawValue: string): { value: number; error?: string } {
    const trimmed = rawValue.trim();
    if (!trimmed) {
      return {
        value: Number.NaN,
        error: "Podaj maksymalną liczbę członków grupy.",
      };
    }

    const parsed = Number(trimmed);
    if (!Number.isInteger(parsed)) {
      return {
        value: Number.NaN,
        error: "Limit członków musi być liczbą całkowitą.",
      };
    }

    if (parsed < group.memberCount) {
      return {
        value: parsed,
        error: `Limit nie może być mniejszy niż obecna liczba członków (${group.memberCount}).`,
      };
    }

    if (parsed < academicMin) {
      return {
        value: parsed,
        error: `Limit nie może być mniejszy niż minimum roku akademickiego (${academicMin}).`,
      };
    }

    if (parsed > academicMax) {
      return {
        value: parsed,
        error: `Limit nie może przekraczać maksimum roku akademickiego (${academicMax}).`,
      };
    }

    return { value: parsed };
  }

  async function handleSubmit(
    event: React.FormEvent<HTMLFormElement>,
  ): Promise<void> {
    event.preventDefault();
    const fieldErrors = validateGroupFields(name, description);
    const capCheck = validateCap(maxMembers);
    const nextErrors: ExtendedGroupFieldErrors = {
      ...fieldErrors,
      ...(capCheck.error ? { maxMembers: capCheck.error } : {}),
    };

    setErrors(nextErrors);
    setServerError(null);

    if (Object.keys(nextErrors).length > 0) {
      if (nextErrors.name) {
        nameRef.current?.focus();
      } else if (nextErrors.description) {
        descriptionRef.current?.focus();
      } else if (nextErrors.maxMembers) {
        maxMembersRef.current?.focus();
      }
      return;
    }

    setSubmitting(true);

    try {
      // Wartość równa maksimum roku akademickiego = brak własnego limitu,
      // dzięki czemu grupa dziedziczy późniejsze zmiany roku.
      // Jeśli grupa nie miała własnego limitu i nic nie zmieniono, nie wysyłamy pola.
      const capUnchanged = capCheck.value === group.maxMembers;
      const nextCap = capCheck.value === academicMax ? null : capCheck.value;

      const payload: {
        name: string;
        description: string;
        maxMembers?: number | null;
      } = {
        name: name.trim(),
        description: description.trim(),
      };

      if (!capUnchanged) {
        payload.maxMembers = nextCap;
      }

      onUpdated(await updateGroup(group.id, payload));
      setSubmitting(false);
    } catch (cause) {
      setServerError(
        cause instanceof Error
          ? cause.message
          : "Nie udało się zapisać zmian. Spróbuj ponownie.",
      );
      setSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={(event) => void handleSubmit(event)}
      noValidate
      className="flex flex-col gap-5 border-y border-foreground py-5"
      aria-label="Edycja grupy"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
        <span>
          Liczebność grupy: {group.memberCount} / {group.maxMembers}
          {group.groupMaxMembers !== null
            ? ` (limit grupy: ${group.groupMaxMembers})`
            : ""}
        </span>
        <span>
          Limit roku akademickiego: min. {academicMin}, maks. {academicMax}
        </span>
      </div>

      <div>
        <div className="mb-1 flex items-baseline justify-between gap-4">
          <label htmlFor="edit-group-name" className={label}>
            Nazwa grupy
          </label>
          <span className="text-xs text-muted">{name.length}/100</span>
        </div>
        <input
          ref={nameRef}
          id="edit-group-name"
          name="name"
          type="text"
          value={name}
          maxLength={100}
          autoComplete="off"
          aria-invalid={Boolean(errors.name)}
          aria-describedby={errors.name ? "edit-group-name-error" : undefined}
          onChange={(event) => {
            setName(event.target.value);
            setServerError(null);
            setErrors((current) => ({ ...current, name: undefined }));
          }}
          className={field}
        />
        {errors.name && (
          <p
            id="edit-group-name-error"
            role="alert"
            className="mt-1 text-sm text-danger"
          >
            {errors.name}
          </p>
        )}
      </div>

      <div>
        <div className="mb-1 flex items-baseline justify-between gap-4">
          <label htmlFor="edit-group-max-members" className={label}>
            Maksymalna liczba członków grupy
          </label>
          <span className="text-xs text-muted">
            {minAllowedCap}–{academicMax}
          </span>
        </div>
        <input
          ref={maxMembersRef}
          id="edit-group-max-members"
          name="maxMembers"
          type="number"
          inputMode="numeric"
          min={minAllowedCap}
          max={academicMax}
          step={1}
          value={maxMembers}
          aria-invalid={Boolean(errors.maxMembers)}
          aria-describedby={
            errors.maxMembers ? "edit-group-max-members-error" : undefined
          }
          onChange={(event) => {
            setMaxMembers(event.target.value);
            setServerError(null);
            setErrors((current) => ({ ...current, maxMembers: undefined }));
          }}
          className={field}
        />
        {errors.maxMembers && (
          <p
            id="edit-group-max-members-error"
            role="alert"
            className="mt-1 text-sm text-danger"
          >
            {errors.maxMembers}
          </p>
        )}
      </div>

      <div>
        <div className="mb-1 flex items-baseline justify-between gap-4">
          <label htmlFor="edit-group-description" className={label}>
            Opis projektu
          </label>
          <span className="text-xs text-muted">{description.length}/2000</span>
        </div>
        <textarea
          ref={descriptionRef}
          id="edit-group-description"
          name="description"
          value={description}
          rows={5}
          maxLength={2000}
          aria-invalid={Boolean(errors.description)}
          aria-describedby={
            errors.description ? "edit-group-description-error" : undefined
          }
          onChange={(event) => {
            setDescription(event.target.value);
            setServerError(null);
            setErrors((current) => ({ ...current, description: undefined }));
          }}
          className={field}
        />
        {errors.description && (
          <p
            id="edit-group-description-error"
            role="alert"
            className="mt-1 text-sm text-danger"
          >
            {errors.description}
          </p>
        )}
      </div>

      {serverError && (
        <p
          role="alert"
          className="border-l-2 border-danger pl-3 text-sm text-danger"
        >
          {serverError}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-end gap-4">
        <button
          type="button"
          onClick={onCancel}
          className="min-h-10 text-sm font-medium underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          Anuluj
        </button>
        <button
          type="submit"
          disabled={submitting}
          className="min-h-10 rounded-[2px] bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting ? "Zapisywanie…" : "Zapisz zmiany"}
        </button>
      </div>
    </form>
  );
}
