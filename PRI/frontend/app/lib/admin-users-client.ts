// PLACEHOLDER: potrzebna jest lista uzytkownikow
// zostawiam jako zadanie dla kogos z backendu!

export type UserRole = "STUDENT" | "PROMOTOR" | "OTHER";

export type AdminUserRow = {
  id: string;
  firstName: string;
  lastName: string;
  studentNumber: string | null;
  email: string;
  role: UserRole;
  groupName: string | null;
  blocked: boolean;
};

export const roleLabels: Record<UserRole, string> = {
  STUDENT: "student",
  PROMOTOR: "promotor",
  OTHER: "inna",
};

function sample(
  id: string,
  firstName: string,
  lastName: string,
  role: UserRole,
  studentNumber: string | null,
  groupName: string | null,
): AdminUserRow {
  return {
    id,
    firstName,
    lastName,
    role,
    studentNumber,
    groupName,
    blocked: false,
    email: `uzytkownik${id}@example.com`,
  };
}

const sampleUsers: AdminUserRow[] = [
  sample("1", "Anna", "Przykładowa", "STUDENT", "000001", "Grupa A"),
  sample("2", "Bartek", "Testowy", "STUDENT", "000002", "Grupa A"),
  sample("3", "Celina", "Wzorcowa", "STUDENT", "000003", null),
  sample("4", "Dawid", "Próbny", "STUDENT", "000004", "Grupa B"),
  sample("5", "Ewa", "Demonstracyjna", "STUDENT", "000005", null),
  sample("6", "Filip", "Przykładowy", "PROMOTOR", null, null),
  sample("7", "Gabriela", "Testowa", "PROMOTOR", null, null),
  sample("8", "Henryk", "Wzorcowy", "OTHER", null, null),
];

export function fetchUsers(): Promise<AdminUserRow[]> {
  return Promise.resolve(sampleUsers);
}

export const bulkActions = {
  block: { label: "Zablokuj konta", change: { blocked: true } },
  unblock: { label: "Odblokuj konta", change: { blocked: false } },
  makeStudent: { label: "Ustaw rolę: student", change: { role: "STUDENT" } },
  makePromotor: { label: "Ustaw rolę: promotor", change: { role: "PROMOTOR" } },
} satisfies Record<string, { label: string; change: Partial<AdminUserRow> }>;

export type BulkAction = keyof typeof bulkActions;

// PLACEHOLDER: zmienia dane tylko w przegladarce, nic nie zapisuje
// backend!!
export function applyBulkAction(
  users: AdminUserRow[],
  ids: string[],
  action: BulkAction,
): Promise<AdminUserRow[]> {
  const { change } = bulkActions[action];

  return Promise.resolve(
    users.map((user) =>
      ids.includes(user.id) ? { ...user, ...change } : user,
    ),
  );
}