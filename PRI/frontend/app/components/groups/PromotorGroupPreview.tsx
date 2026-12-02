"use client";

import { useEffect, useState } from "react";
import { GroupSummary, searchGroups } from "../../lib/groups-client";
import GroupMembers from "./GroupMembers";

type Props = {
  groupId: string;
  groupName: string;
  accepted: boolean;
};

export default function PromotorGroupPreview({ groupId, groupName, accepted }: Props) {
  const [group, setGroup] = useState<GroupSummary | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");

  useEffect(() => {
    let active = true;

    // TODO: replace with GET /groups/:id when the backend provides it.
    searchGroups({ search: groupName, limit: 100 })
      .then((result) => {
        if (!active) return;
        const found = result.items.find((item) => item.id === groupId) ?? null;
        setGroup(found);
        setStatus(found ? "ready" : "error");
      })
      .catch(() => {
        if (active) setStatus("error");
      });

    return () => {
      active = false;
    };
  }, [groupId, groupName]);

  if (status === "loading") {
    return (
      <p role="status" className="text-muted">
        Pobieranie danych grupy…
      </p>
    );
  }

  if (!group) {
    return (
      <p role="alert" className="text-danger">
        Nie udało się pobrać danych grupy.
      </p>
    );
  }

  return (
    <div className="space-y-2">
      <p className="max-w-[70ch]">{group.description}</p>
      <p>
        Lider: {group.leader.firstName} {group.leader.lastName} · skład{" "}
        {group.memberCount} / {group.maxMembers}
      </p>
      {accepted ? (
        <GroupMembers groupId={groupId} />
      ) : (
        <p className="text-muted">Lista członków będzie widoczna po akceptacji.</p>
      )}
    </div>
  );
}