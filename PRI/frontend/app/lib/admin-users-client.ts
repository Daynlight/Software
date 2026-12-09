import { request } from "./admin-client";

export type UserRole = "STUDENT" | "PROMOTOR" | "OTHER";

export type AdminUserRow = {
  id: string;
  firstName: string;
  lastName: string;
  studentNumber: string | null;
  email: string | null;
  role: UserRole;
};

export type AdminUserPage = {
  items: AdminUserRow[];
  total: number;
  totalPages: number;
};

export const roleLabels: Record<UserRole, string> = {
  STUDENT: "student",
  PROMOTOR: "promotor",
  OTHER: "inna",
};

export function fetchUsers(query: {
  search: string;
  role: string;
  page: number;
}): Promise<AdminUserPage> {
  const params = new URLSearchParams({ page: String(query.page) });

  if (query.search) params.set("search", query.search);
  if (query.role) params.set("role", query.role);

  return request<AdminUserPage>(`/users?${params}`);
}

export function setPromotorRole(userIds: string[], enabled: boolean) {
  return request<{ updated: number }>("/users/promotor/bulk", "POST", {
    userIds,
    enabled,
  });
}