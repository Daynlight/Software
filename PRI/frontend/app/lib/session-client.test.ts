import { chooseStudentType, fetchCurrentUser, logout } from "./session-client";

const user = { id: "123", firstName: "Jan", lastName: "Kowalski" };

function response(body: unknown, ok = true): Response {
  return { ok, json: () => Promise.resolve(body) } as Response;
}

const fetchMock = jest.fn();

beforeEach(() => {
  fetchMock.mockReset();
  global.fetch = fetchMock as unknown as typeof fetch;
});

describe("fetchCurrentUser", () => {
  it("returns the authenticated user", async () => {
    fetchMock.mockResolvedValue(response(user));

    await expect(fetchCurrentUser()).resolves.toEqual(user);
    expect(fetchMock).toHaveBeenCalledWith("/api/auth/me");
  });

  it("returns null for an unauthorized response", async () => {
    fetchMock.mockResolvedValue(response(null, false));

    await expect(fetchCurrentUser()).resolves.toBeNull();
  });

  it("returns null when the request fails", async () => {
    fetchMock.mockRejectedValue(new Error("network"));

    await expect(fetchCurrentUser()).resolves.toBeNull();
  });
});

describe("chooseStudentType", () => {
  it("saves the selected student type", async () => {
    fetchMock.mockResolvedValue(response({ studentType: "ZAOCZNY" }));

    await expect(chooseStudentType("ZAOCZNY")).resolves.toEqual({
      studentType: "ZAOCZNY",
    });
    expect(fetchMock).toHaveBeenCalledWith("/api/auth/me/student-type", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ studentType: "ZAOCZNY" }),
    });
  });

  it("surfaces the backend error", async () => {
    fetchMock.mockResolvedValue(
      response({ message: "Tryb studiów został już wybrany." }, false),
    );

    await expect(chooseStudentType("DZIENNY")).rejects.toThrow(
      "Tryb studiów został już wybrany.",
    );
  });

  it('joins array validation messages', async () => {
    fetchMock.mockResolvedValue(
      response({ message: ['Błąd 1', 'Błąd 2'] }, false),
    );

    await expect(chooseStudentType('DZIENNY')).rejects.toThrow('Błąd 1, Błąd 2');
  });

  it('uses a fallback when the backend has no message', async () => {
    fetchMock.mockResolvedValue(response({}, false));

    await expect(chooseStudentType('DZIENNY')).rejects.toThrow(
      'Nie udało się zapisać trybu studiów.',
    );
  });

  it('rejects a response without confirmation of the selected type', async () => {
    fetchMock.mockResolvedValue(response({ studentType: 'DZIENNY' }));

    await expect(chooseStudentType('ZAOCZNY')).rejects.toThrow(
      'Serwer nie potwierdził zapisu trybu studiów.',
    );
  });
});

describe("logout", () => {
  it("posts to the logout endpoint", async () => {
    fetchMock.mockResolvedValue(response(null));

    await logout();

    expect(fetchMock).toHaveBeenCalledWith("/api/auth/logout", {
      method: "POST",
    });
  });

  it("does not throw when the request fails", async () => {
    fetchMock.mockRejectedValue(new Error("network"));

    await expect(logout()).resolves.toBeUndefined();
  });
});
