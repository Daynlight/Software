export type Admin = {
  id: string;
  email: string;
  name?: string | null;
  isActive?: boolean;
};

const TOKEN_KEY = "pri_admin_token";

export class AdminApiError extends Error {
  constructor(public status: number) {
    super("admin request failed");
  }
}

export function getAdminToken(): string | null {
  return sessionStorage.getItem(TOKEN_KEY);
}

export function logoutAdmin(): void {
  sessionStorage.removeItem(TOKEN_KEY);
}

export async function request<T>(
  path: string,
  method = "GET",
  body?: unknown,
): Promise<T> {
  const headers: Record<string, string> = {};
  const token = getAdminToken();

  if (token) headers.Authorization = `Bearer ${token}`;
  if (body) headers["Content-Type"] = "application/json";

  const response = await fetch(`/api/admin${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  if (!response.ok) {
    if (response.status === 401) logoutAdmin();
    throw new AdminApiError(response.status);
  }

  return (await response.json()) as T;
}

export async function loginAdmin(
  email: string,
  password: string,
): Promise<void> {
  const result = await request<{ access_token: string }>("/auth/login", "POST", {
    email,
    password,
  });

  sessionStorage.setItem(TOKEN_KEY, result.access_token);
}

export function fetchCurrentAdmin(): Promise<Admin> {
  return request<Admin>("/me");
}

export function listAdmins(): Promise<Admin[]> {
  return request<Admin[]>("");
}

export function createAdmin(data: {
  email: string;
  password: string;
  name?: string;
}): Promise<Admin> {
  return request<Admin>("", "POST", data);
}

export function removeAdmin(id: string) {
  return request<{ success: boolean }>(`/${id}`, "DELETE");
}

export function setAdminActive(id: string, isActive: boolean) {
  return request<{ success: boolean }>(`/${id}/active`, "PATCH", { isActive });
}

export function changeAdminPassword(
  currentPassword: string,
  newPassword: string,
) {
  return request<{ success: boolean }>("/me/password", "PATCH", {
    currentPassword,
    newPassword,
  });
}