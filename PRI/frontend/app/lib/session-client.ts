export type StudentType = "DZIENNY" | "ZAOCZNY";

export interface UsosUser {
  id: string;
  firstName: string;
  lastName: string;
  studentNumber: string | null;
  email: string | null;
  photoUrl: string | null;
  role?: "STUDENT" | "OTHER" | "PROMOTOR";
  studentType?: StudentType | null;
}

export async function chooseStudentType(
  studentType: StudentType,
): Promise<{ studentType: StudentType }> {
  const response = await fetch("/api/auth/me/student-type", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ studentType }),
  });
  const payload = (await response.json()) as {
    studentType?: StudentType;
    message?: string | string[];
  };

  if (!response.ok) {
    const message = Array.isArray(payload.message)
      ? payload.message.join(", ")
      : payload.message;
    throw new Error(message || "Nie udało się zapisać trybu studiów.");
  }
  if (payload.studentType !== studentType) {
    throw new Error("Serwer nie potwierdził zapisu trybu studiów.");
  }

  return { studentType: payload.studentType };
}

export async function fetchCurrentUser(): Promise<UsosUser | null> {
  try {
    const response = await fetch("/api/auth/me");

    return response.ok ? ((await response.json()) as UsosUser) : null;
  } catch {
    return null;
  }
}

export async function logout(): Promise<void> {
  try {
    await fetch("/api/auth/logout", { method: "POST" });
  } catch {
    return;
  }
}
