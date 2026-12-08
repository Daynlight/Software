import {
  cancelRequest,
  decideRequest,
  fetchAcceptedRequests,
  fetchGroupRequests,
  fetchPromotors,
  fetchPromotorCapacity,
  fetchReceivedRequests,
  sendRequest,
  updatePromotorCapacity,
} from "./promotors-client";

const fetchMock = jest.fn();

function response(body: unknown, ok = true): Response {
  return {
    ok,
    status: ok ? 200 : 400,
    json: () => Promise.resolve(body),
  } as Response;
}

beforeEach(() => {
  fetchMock.mockReset();
  global.fetch = fetchMock as unknown as typeof fetch;
});

describe("promotors-client", () => {
  it("fetches promotors with same-origin cookies", async () => {
    const items = [{ id: "p1", firstName: "Anna", lastName: "Nowak", email: null }];
    fetchMock.mockResolvedValue(response(items));

    await expect(fetchPromotors()).resolves.toEqual(items);
    expect(fetchMock).toHaveBeenCalledWith("/api/promotors", { credentials: "same-origin" });
  });

  it("fetches requests sent by a group", async () => {
    fetchMock.mockResolvedValue(response([]));
    await expect(fetchGroupRequests("g1")).resolves.toEqual([]);
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/promotors/groups/g1/requests",
      { credentials: "same-origin" },
    );
  });

  it("fetches received requests and confirmed projects", async () => {
    fetchMock.mockResolvedValue(response([]));
    await fetchReceivedRequests();
    await fetchAcceptedRequests();

    expect(fetchMock).toHaveBeenNthCalledWith(
      1, "/api/promotors/requests", { credentials: "same-origin" },
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      2, "/api/promotors/requests?status=ACCEPTED", { credentials: "same-origin" },
    );
  });

  it("fetches and updates promotor project capacity", async () => {
    const capacity = { maxProjects: 2, acceptedProjects: 1 };
    fetchMock.mockResolvedValue(response(capacity));

    await expect(fetchPromotorCapacity()).resolves.toEqual(capacity);
    await expect(updatePromotorCapacity(2)).resolves.toEqual(capacity);

    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      "/api/promotors/me/capacity",
      { credentials: "same-origin" },
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      "/api/promotors/me/capacity",
      {
        credentials: "same-origin",
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ maxProjects: 2 }),
      },
    );
  });

  it("sends a group application as JSON", async () => {
    fetchMock.mockResolvedValue(response({ id: "r1" }));
    await sendRequest("g1", "p1");

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/promotors/groups/g1/requests",
      {
        credentials: "same-origin",
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ promotorId: "p1" }),
      },
    );
  });

  it("cancels a request", async () => {
    fetchMock.mockResolvedValue(response({ cancelled: true }));
    await cancelRequest("r1");
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/promotors/requests/r1/cancel",
      { credentials: "same-origin", method: "POST" },
    );
  });

  it("accepts without a message", async () => {
    fetchMock.mockResolvedValue(response({}));
    await decideRequest("r1", "accept");
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/promotors/requests/r1/accept",
      { credentials: "same-origin", method: "POST" },
    );
  });

  it("rejects with a trimmed message", async () => {
    fetchMock.mockResolvedValue(response({}));
    await decideRequest("r1", "reject", "  Powód  ");
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/promotors/requests/r1/reject",
      {
        credentials: "same-origin",
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: "Powód" }),
      },
    );
  });

  it("uses backend error message", async () => {
    fetchMock.mockResolvedValue(response({ message: "Brak uprawnień" }, false));
    await expect(cancelRequest("r1")).rejects.toThrow("Brak uprawnień");
  });

  it("uses fallback message when error response is not JSON", async () => {
    fetchMock.mockResolvedValue({
      ok: false,
      json: () => Promise.reject(new Error("not json")),
    });
    await expect(fetchPromotors()).rejects.toThrow("Request failed");
  });
});
