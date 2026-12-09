"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  fetchAcceptedRequests,
  PromotorRequest,
} from "../../lib/promotors-client";
import PromotorCapacitySettings from "./PromotorCapacitySettings";
import PromotorGroupPreview from "./PromotorGroupPreview";

export default function PromotorProjects() {
  const [projects, setProjects] = useState<PromotorRequest[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [reloadKey, setReloadKey] = useState(0);
  const [openId, setOpenId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    fetchAcceptedRequests()
      .then((items) => {
        if (active) {
          setProjects(items);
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

  return (
    <div className="mx-auto w-full max-w-[1040px]">
      <h1 className="font-serif text-[32px] leading-[48px] lg:text-[40px]">
        Prowadzone projekty inżynierskie
      </h1>

      <PromotorCapacitySettings />

      {status === "loading" && (
        <p role="status" className="mt-4 text-muted">
          Pobieranie projektów…
        </p>
      )}

      {status === "error" && (
        <div role="alert" className="mt-4">
          <p className="text-sm text-danger">Nie udało się pobrać projektów.</p>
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

      {status === "ready" && projects.length === 0 && (
        <div className="mt-4">
          <p className="text-muted">
            Nie prowadzisz jeszcze żadnego projektu. Pojawi się tutaj po
            zaakceptowaniu zgłoszenia.
          </p>
          <Link
            href="/zgloszenia"
            className="mt-4 inline-block rounded-[2px] bg-primary px-6 py-[13px] text-[15px] font-semibold leading-5 text-primary-foreground"
          >
            Przejdź do zgłoszeń
          </Link>
        </div>
      )}

      {status === "ready" && projects.length > 0 && (
        <>
          <p className="mt-[10px] text-[15px] leading-[22px] text-muted">
            Liczba prowadzonych grup: {projects.length}
          </p>
          <ul className="mt-6 border-t border-foreground">
            {projects.map((project) => {
              const open = openId === project.id;

              return (
                <li key={project.id} className="border-b border-border py-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h2 className="font-serif text-2xl">{project.groupName}</h2>
                    <button
                      type="button"
                      aria-expanded={open}
                      aria-label={`${open ? "Ukryj" : "Pokaż"} szczegóły: ${project.groupName}`}
                      onClick={() => setOpenId(open ? null : project.id)}
                      className="min-h-10 rounded-[2px] border border-primary px-4 py-2 text-sm font-semibold text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                    >
                      {open ? "Ukryj szczegóły" : "Pokaż szczegóły"}
                    </button>
                  </div>
                  {open && (
                    <div className="mt-4 bg-surface p-4">
                      <PromotorGroupPreview
                        groupId={project.groupId}
                        groupName={project.groupName}
                        accepted
                      />
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}