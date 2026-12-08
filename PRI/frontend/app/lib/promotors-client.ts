export type PromotorRequestStatus = "PENDING" | "ACCEPTED_BY_PROMOTOR" | "ACCEPTED" | "REJECTED";

export type PromotorRequest = {
  id: string;
  groupId: string;
  groupName: string;
  promotorId: string;
  promotorName: string;
  promotorEmail: string | null;
  status: PromotorRequestStatus;
  createdAt: string;
  /** Promotor's note; the backend does not return it yet. */
  message?: string | null;
};

export type Promotor = {
  id: string;
  firstName: string;
  lastName: string;
  email: string | null;
};

export type PromotorCapacity = {
  maxProjects: number;
  acceptedProjects: number;
};

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`/api/promotors${path}`, {
    credentials: "same-origin",
    ...init,
  });

  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(body?.message ?? "Request failed");
  }

  return (await response.json()) as T;
}

export function fetchPromotors(): Promise<Promotor[]> {
  return call<Promotor[]>("");
}

export function fetchGroupRequests(groupId: string): Promise<PromotorRequest[]> {
  return call<PromotorRequest[]>(`/groups/${groupId}/requests`);
}

export function sendRequest(groupId: string, promotorId: string): Promise<unknown> {
  return call(`/groups/${groupId}/requests`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ promotorId }),
  });
}

export function cancelRequest(requestId: string): Promise<unknown> {
  return call(`/requests/${requestId}/cancel`, { method: "POST" });
}

export function fetchReceivedRequests(): Promise<PromotorRequest[]> {
  return call<PromotorRequest[]>("/requests");
}

export function decideRequest(
  requestId: string,
  action: "accept" | "reject",
  message?: string,
): Promise<unknown> {
  const note = message?.trim();

  return call(`/requests/${requestId}/${action}`, {
    method: "POST",
    ...(note
      ? {
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ message: note }),
        }
      : {}),
  });
}

export function fetchAcceptedRequests(): Promise<PromotorRequest[]> {
  return call<PromotorRequest[]>("/requests?status=ACCEPTED");
}

export function fetchPromotorCapacity(): Promise<PromotorCapacity> {
  return call<PromotorCapacity>("/me/capacity");
}

export function updatePromotorCapacity(
  maxProjects: number,
): Promise<PromotorCapacity> {
  return call<PromotorCapacity>("/me/capacity", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ maxProjects }),
  });
}