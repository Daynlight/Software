import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import PromotorRequestsInbox from "./PromotorRequestsInbox";

jest.mock("./PromotorGroupPreview", () => ({
  __esModule: true,
  default: ({ groupId }: { groupId: string }) => <p>preview:{groupId}</p>,
}));

const fetchMock = jest.fn();
const pending = {
  id: "request-1",
  groupId: "group-1",
  groupName: "Zespół A",
  promotorId: "promotor-1",
  promotorName: "Anna Nowak",
  promotorEmail: null,
  status: "PENDING",
  message: null,
  createdAt: "2026-11-02T10:00:00.000Z",
};

function response(body: unknown, ok = true): Response {
  return {
    ok,
    status: ok ? 200 : 409,
    json: () => Promise.resolve(body),
  } as Response;
}

/** GET requests receive successive lists; POST uses a separate response. */
function mockApi(lists: unknown[][], post = response({})) {
  let index = 0;
  fetchMock.mockImplementation((_url: string, init?: RequestInit) => {
    if (init?.method === "POST") return Promise.resolve(post);
    const items = lists[Math.min(index, lists.length - 1)];
    index += 1;
    return Promise.resolve(response(items));
  });
}

beforeEach(() => {
  fetchMock.mockReset();
  global.fetch = fetchMock as unknown as typeof fetch;
});

describe("PromotorRequestsInbox", () => {
  it("loads requests and displays their groups", async () => {
    mockApi([[pending]]);

    render(<PromotorRequestsInbox />);

    expect(await screen.findByRole("button", { name: "Zespół A" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Akceptuj: Zespół A" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Odrzuć: Zespół A" })).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/promotors/requests",
      expect.objectContaining({ credentials: "same-origin" }),
    );
  });

  it("shows empty state", async () => {
    mockApi([[]]);
    render(<PromotorRequestsInbox />);

    expect(await screen.findByText("Brak zgłoszeń.")).toBeInTheDocument();
  });

  it("filters only pending requests", async () => {
    mockApi([[pending, { ...pending, id: "request-2", groupName: "Zespół B", status: "REJECTED" }]]);
    render(<PromotorRequestsInbox />);

    expect(await screen.findByRole("button", { name: "Zespół B" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("checkbox", { name: "Tylko oczekujące" }));

    expect(screen.getByRole("button", { name: "Zespół A" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Zespół B" })).not.toBeInTheDocument();
  });

  it("opens and closes group preview", async () => {
    mockApi([[pending]]);
    render(<PromotorRequestsInbox />);

    const groupButton = await screen.findByRole("button", { name: "Zespół A" });
    fireEvent.click(groupButton);
    expect(screen.getByText("preview:group-1")).toBeInTheDocument();
    fireEvent.click(groupButton);
    expect(screen.queryByText("preview:group-1")).not.toBeInTheDocument();
  });

  it("accepts a request without optional note and refreshes the list", async () => {
    mockApi([[pending], [{ ...pending, status: "ACCEPTED" }]]);
    render(<PromotorRequestsInbox />);

    fireEvent.click(await screen.findByRole("button", { name: "Akceptuj: Zespół A" }));
    expect(screen.getByText("Uwagi dla grupy (opcjonalnie)")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Potwierdź akceptację" }));

    expect(
      await screen.findByText(
<<<<<<< HEAD
        "Zgłoszenie zostało zaakceptowane. Grupa została zablokowana.",
=======
        "Zgłoszenie zostało zaakceptowane.",
>>>>>>> dev
      ),
    ).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/promotors/requests/request-1/accept",
      { method: "POST", credentials: "include" },
    );
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(3));
  });

  it("accepts a request with an optional, trimmed note", async () => {
    mockApi([[pending], [pending]]);
    render(<PromotorRequestsInbox />);
    fireEvent.click(await screen.findByRole("button", { name: "Akceptuj: Zespół A" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Uwagi dla grupy (opcjonalnie)" }), {
      target: { value: "  Dobry temat  " },
    });
    fireEvent.click(screen.getByRole("button", { name: "Potwierdź akceptację" }));

    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/promotors/requests/request-1/accept",
        expect.objectContaining({
          method: "POST",
          body: JSON.stringify({ message: "Dobry temat" }),
        }),
      ),
    );
  });

  it("requires a reason before rejecting a request", async () => {
    mockApi([[pending]]);
    render(<PromotorRequestsInbox />);

    fireEvent.click(await screen.findByRole("button", { name: "Odrzuć: Zespół A" }));
    fireEvent.click(screen.getByRole("button", { name: "Potwierdź odrzucenie" }));

    expect(screen.getByRole("alert")).toHaveTextContent("Podaj uzasadnienie odrzucenia.");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("rejects a request with a trimmed reason", async () => {
    mockApi([[pending], [{ ...pending, status: "REJECTED" }]]);
    render(<PromotorRequestsInbox />);

    fireEvent.click(await screen.findByRole("button", { name: "Odrzuć: Zespół A" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Uzasadnienie odrzucenia (wymagane)" }), {
      target: { value: "  Za duży zakres  " },
    });
    fireEvent.click(screen.getByRole("button", { name: "Potwierdź odrzucenie" }));

    expect(await screen.findByText("Zgłoszenie zostało odrzucone.")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/promotors/requests/request-1/reject",
      expect.objectContaining({
        method: "POST",
        credentials: "include",
        body: JSON.stringify({ message: "Za duży zakres" }),
      }),
    );
  });

  it("shows the backend error when a decision fails", async () => {
    mockApi([[pending], [pending]], response({ message: "Brak uprawnień" }, false));
    render(<PromotorRequestsInbox />);

    fireEvent.click(await screen.findByRole("button", { name: "Akceptuj: Zespół A" }));
    fireEvent.click(screen.getByRole("button", { name: "Potwierdź akceptację" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Brak uprawnień");
  });

  it("shows a loading error and retries", async () => {
    fetchMock
      .mockResolvedValueOnce(response({ message: "Server error" }, false))
      .mockResolvedValueOnce(response([pending]));
    render(<PromotorRequestsInbox />);

    fireEvent.click(await screen.findByRole("button", { name: "Spróbuj ponownie" }));
    expect(await screen.findByRole("button", { name: "Zespół A" })).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
