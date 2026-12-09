import { AdminApiError, getAdminToken, logoutAdmin } from "./admin-client";

const BASE = "/api/admin/academic-years";

export type AcademicYearSettings = {
  min_users_in_group: number;
  max_users_in_group: number;
  group_creation_starts_at: string;
  project_starts_at: string;
  defense_registration_starts_at: string;
  defense_starts_at: string;
  ends_at: string | null;
  is_active: boolean;
};

function yearUrl(year: string) {
  return `${BASE}/${encodeURIComponent(encodeURIComponent(year))}`;
}

async function send(url: string, method: string, body?: unknown) {
  const response = await fetch(url, {
    method,
    headers: {
      Authorization: `Bearer ${getAdminToken()}`,
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
  });

  if (!response.ok) {
    if (response.status === 401) logoutAdmin();
    throw new AdminApiError(response.status);
  }

  return (await response.json()) as AcademicYearSettings;
}

export async function fetchAcademicYear(
  year: string,
): Promise<AcademicYearSettings | null> {
  try {
    return await send(yearUrl(year), "GET");
  } catch (cause) {
    if (cause instanceof AdminApiError && cause.status === 404) return null;
    throw cause;
  }
}

export function createAcademicYear(year: string, data: AcademicYearSettings) {
  return send(BASE, "POST", { year, ...data });
}

export function updateAcademicYear(year: string, data: AcademicYearSettings) {
  return send(yearUrl(year), "PATCH", data);
}
