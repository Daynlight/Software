"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Card from "../../components/Card";
import { chooseStudentType, StudentType } from "../../lib/session-client";

const choices: { value: StudentType; label: string }[] = [
  { value: "DZIENNY", label: "Student dzienny" },
  { value: "ZAOCZNY", label: "Student zaoczny" },
];

export default function StudentTypePage() {
  const router = useRouter();
  const [selected, setSelected] = useState<StudentType | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleContinue() {
    if (!selected || saving) {
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await chooseStudentType(selected);
      router.replace("/dashboard");
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Nie udało się zapisać trybu studiów.",
      );
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-[720px]">
      <h1 className="sr-only">Wybór trybu studiów</h1>
      <Card id="tryb-studiow" title="Wybierz tryb studiów">
        {!confirming ? (
          <fieldset className="flex flex-col gap-4">
            <legend className="sr-only">Wybierz tryb studiów</legend>
            {choices.map((choice) => (
              <label
                key={choice.value}
                className="flex cursor-pointer items-center gap-3 rounded border border-field p-4"
              >
                <input
                  type="radio"
                  name="studentType"
                  value={choice.value}
                  checked={selected === choice.value}
                  onChange={() => {
                    setSelected(choice.value);
                    setError(null);
                  }}
                />
                <span>{choice.label}</span>
              </label>
            ))}
            <button
              type="button"
              disabled={!selected}
              onClick={() => setConfirming(true)}
              className="self-end rounded-[2px] bg-primary px-6 py-[13px] text-[15px] font-semibold leading-5 text-primary-foreground disabled:cursor-not-allowed disabled:opacity-50"
            >
              Dalej
            </button>
          </fieldset>
        ) : (
          <div className="flex flex-col gap-5">
            <p>
              Czy jesteś pewny że to dobry wybór? Aby go zmienić w przyszłości,
              potrzebne będzie zgłoszenie do admina.
            </p>
            {error && (
              <p role="alert" className="text-sm text-red-700">
                {error}
              </p>
            )}
            <div className="flex flex-wrap justify-end gap-3">
              <button
                type="button"
                disabled={saving}
                onClick={() => {
                  setConfirming(false);
                  setError(null);
                }}
                className="rounded border border-field px-6 py-[13px] text-[15px] font-semibold leading-5 disabled:opacity-50"
              >
                Anuluj
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleContinue()}
                className="rounded-[2px] bg-primary px-6 py-[13px] text-[15px] font-semibold leading-5 text-primary-foreground disabled:opacity-50"
              >
                {saving ? "Zapisywanie…" : "Kontynuuj"}
              </button>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
