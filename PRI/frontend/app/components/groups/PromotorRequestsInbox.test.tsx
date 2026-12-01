import { fireEvent, render, screen } from "@testing-library/react";
import PromotorRequestsInbox from "./PromotorRequestsInbox";

const fetchMock = jest.fn();

function response(body: unknown, ok = true): Response {
  return { ok, status: ok ? 200 : 500, json: () => Promise.resolve(body) } as Response;
}

const pending = {
  id: "request-1",
  groupId: "group-1",
  groupName: "Zespół A",
  status: "PENDING",
  createdAt: "2026-11-02T10:00:00.000Z",
};

const group = {
  id: "group-1",
  name: "Zespół A",
  description: "Opis projektu",
  leader: { id: "u1", firstName: "Jan", lastName: "Kowalski" },
  memberCount: 3,
  maxMembers: 6,
};

function postCall() {
  return fetchMock.mock.calls.find(([, init]) => init?.method === "POST");
}

beforeEach(() => {
  fetchMock.mockReset();
  global.fetch = fetchMock as unknown as typeof fetch;
});

describe("PromotorRequestsInbox", () => {
  it("lists received requests", async () => {
    fetchMock.mockResolvedValue(response([pending]));

    render(<PromotorRequestsInbox />);

    expect(await screen.findByRole("button", { name: "Zespół A" })).toBeInTheDocument();
    expect(screen.getByText("Oczekuje")).toBeInTheDocument();
    expect(screen.getByText("02.11.2026")).toBeInTheDocument();
  });

  it("shows the promotor message once the backend returns it", async () => {
    fetchMock.mockResolvedValue(
      response([{ ...pending, status: "REJECTED", message: "Zakres zbyt szeroki" }]),
    );

    render(<PromotorRequestsInbox />);

    expect(await screen.findByText("Zakres zbyt szeroki")).toBeInTheDocument();
  });

  it("accepts with an optional note", async () => {
    fetchMock.mockResolvedValue(response([pending]));

    render(<PromotorRequestsInbox />);
    fireEvent.click(await screen.findByRole("button", { name: "Akceptuj: Zespół A" }));
    expect(screen.getByText("Akceptacji nie można cofnąć.")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Uwagi dla grupy (opcjonalnie)"), {
      target: { value: "Proszę o plan pracy" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Potwierdź akceptację" }));

    expect(
      await screen.findByText("Zgłoszenie zostało zaakceptowane."),
    ).toBeInTheDocument();
    const [url, init] = postCall()!;
    expect(url).toBe("/api/promotors/requests/request-1/accept");
    expect(init.body).toBe(JSON.stringify({ message: "Proszę o plan pracy" }));
  });

  it("accepts without a note and sends no body", async () => {
    fetchMock.mockResolvedValue(response([pending]));

    render(<PromotorRequestsInbox />);
    fireEvent.click(await screen.findByRole("button", { name: "Akceptuj: Zespół A" }));
    fireEvent.click(screen.getByRole("button", { name: "Potwierdź akceptację" }));

    await screen.findByText("Zgłoszenie zostało zaakceptowane.");
    expect(postCall()![1].body).toBeUndefined();
  });

  it("requires a reason to reject", async () => {
    fetchMock.mockResolvedValue(response([pending]));

    render(<PromotorRequestsInbox />);
    fireEvent.click(await screen.findByRole("button", { name: "Odrzuć: Zespół A" }));
    fireEvent.click(screen.getByRole("button", { name: "Potwierdź odrzucenie" }));

    expect(screen.getByRole("alert")).toHaveTextContent("Podaj uzasadnienie odrzucenia.");
    expect(postCall()).toBeUndefined();

    fireEvent.change(screen.getByLabelText("Uzasadnienie odrzucenia (wymagane)"), {
      target: { value: "Zakres zbyt szeroki" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Potwierdź odrzucenie" }));

    expect(await screen.findByText("Zgłoszenie zostało odrzucone.")).toBeInTheDocument();
    expect(postCall()![1].body).toBe(JSON.stringify({ message: "Zakres zbyt szeroki" }));
  });

  it("closes the decision form without saving", async () => {
    fetchMock.mockResolvedValue(response([pending]));

    render(<PromotorRequestsInbox />);
    fireEvent.click(await screen.findByRole("button", { name: "Odrzuć: Zespół A" }));
    fireEvent.click(screen.getByRole("button", { name: "Anuluj" }));

    expect(screen.queryByLabelText(/Uzasadnienie/)).not.toBeInTheDocument();
    expect(postCall()).toBeUndefined();
  });

  it("shows the group description before the decision", async () => {
    fetchMock.mockImplementation((url: string) =>
      Promise.resolve(
        url.startsWith("/api/groups")
          ? response({ items: [group] })
          : response([pending]),
      ),
    );

    render(<PromotorRequestsInbox />);
    fireEvent.click(await screen.findByRole("button", { name: "Zespół A" }));

    expect(await screen.findByText("Opis projektu")).toBeInTheDocument();
    expect(
      screen.getByText("Lista członków będzie widoczna po akceptacji."),
    ).toBeInTheDocument();
  });

  it("filters pending requests", async () => {
    fetchMock.mockResolvedValue(response([{ ...pending, status: "REJECTED" }]));

    render(<PromotorRequestsInbox />);
    await screen.findByText("Odrzucone");
    fireEvent.click(screen.getByRole("checkbox", { name: "Tylko oczekujące" }));

    expect(screen.getByText("Brak zgłoszeń.")).toBeInTheDocument();
  });

  it("shows an error and retries", async () => {
    fetchMock
      .mockResolvedValueOnce(response(null, false))
      .mockResolvedValueOnce(response([]));

    render(<PromotorRequestsInbox />);
    fireEvent.click(await screen.findByRole("button", { name: "Spróbuj ponownie" }));

    expect(await screen.findByText("Brak zgłoszeń.")).toBeInTheDocument();
  });
});
