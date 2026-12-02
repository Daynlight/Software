import { fireEvent, render, screen } from "@testing-library/react";
import PromotorApplications from "./PromotorApplications";

const fetchMock = jest.fn();

function response(body: unknown, ok = true): Response {
  return { ok, status: ok ? 200 : 409, json: () => Promise.resolve(body) } as Response;
}

const pending = {
  id: "request-1",
  promotorId: "promotor-1",
  promotorName: "Anna Wiśniewska",
  promotorEmail: null,
  status: "PENDING",
  createdAt: "2026-11-02T10:00:00.000Z",
};

const promotors = [
  { id: "promotor-1", firstName: "Anna", lastName: "Wiśniewska", email: null },
  { id: "promotor-2", firstName: "Piotr", lastName: "Mazur", email: "pm@example.com" },
];

const members = [
  { id: "m1", role: "LEADER", user: { firstName: "Jan", lastName: "Kowalski" } },
];

const props = {
  groupId: "group-1",
  groupName: "Zespół A",
  groupDescription: "Opis projektu",
  memberCount: 4,
  maxMembers: 6,
};

/** Answers by URL; `requests` is consumed one list per fetch, the last one repeats. */
function mockApi(requests: unknown[][], post = response({})) {
  fetchMock.mockImplementation((url: string, init?: RequestInit) => {
    if (init?.method === "POST") return Promise.resolve(post);
    if (url.endsWith("/members")) return Promise.resolve(response(members));
    if (url === "/api/promotors") return Promise.resolve(response(promotors));
    return Promise.resolve(
      response(requests.length > 1 ? requests.shift() : requests[0]),
    );
  });
}

async function choosePromotor(id = "promotor-2") {
  fireEvent.change(await screen.findByRole("combobox", { name: "Promotor" }), {
    target: { value: id },
  });
}

function typeTopic(value = "System rezerwacji sal") {
  fireEvent.change(screen.getByLabelText("Temat"), { target: { value } });
}

beforeEach(() => {
  window.localStorage.clear();
  fetchMock.mockReset();
  global.fetch = fetchMock as unknown as typeof fetch;
});

describe("PromotorApplications", () => {
  it("lists sent applications", async () => {
    mockApi([[pending]]);

    render(<PromotorApplications {...props} />);

    expect(await screen.findByText("Anna Wiśniewska")).toBeInTheDocument();
    expect(screen.getByText("Oczekuje")).toBeInTheDocument();
    expect(screen.getByText("02.11.2026")).toBeInTheDocument();
  });

  it("shows promotor remarks in the table and in the preview", async () => {
    mockApi([[{ ...pending, status: "REJECTED", message: "Zakres zbyt szeroki" }]]);

    render(<PromotorApplications {...props} />);
    expect(await screen.findByText("Zakres zbyt szeroki")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Podgląd zgłoszenia/ }));
    expect(screen.getByRole("heading", { name: "Podgląd zgłoszenia" })).toBeInTheDocument();
    expect(screen.getByText("Uwagi promotora", { selector: "span" })).toBeInTheDocument();
    expect(screen.getAllByText("Zakres zbyt szeroki")).toHaveLength(1);
  });

  it("cancels a pending application", async () => {
    mockApi([[pending], []]);

    render(<PromotorApplications {...props} />);
    fireEvent.click(await screen.findByRole("button", { name: /Anuluj zgłoszenie/ }));

    expect(
      await screen.findByText("Nie wysłano jeszcze żadnych zgłoszeń."),
    ).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/promotors/requests/request-1/cancel",
      expect.objectContaining({ method: "POST" }),
    );
  });

  it("locks the choice after a promotor accepts", async () => {
    mockApi([[{ ...pending, status: "ACCEPTED" }]]);

    render(<PromotorApplications {...props} />);

    expect(await screen.findByText("Zaakceptowane")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Anuluj/ })).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Wyślij zgłoszenie" }),
    ).not.toBeInTheDocument();
  });

  it("sends an application to another promotor", async () => {
    mockApi([[pending]]);

    render(<PromotorApplications {...props} />);
    fireEvent.click(await screen.findByRole("button", { name: "Utwórz zgłoszenie" }));

    expect(await screen.findByRole("option", { name: /Anna/ })).toBeDisabled();
    expect(screen.getByLabelText("Nazwa grupy")).toHaveValue("Zespół A");
    expect(screen.getByRole("button", { name: "Wyślij zgłoszenie" })).toBeDisabled();
    typeTopic();
    await choosePromotor();
    expect(screen.getByText("Promotor", { selector: "span.border" })).toBeInTheDocument();
    expect(screen.getByDisplayValue("Opis projektu")).toBeInTheDocument();
    expect(await screen.findByDisplayValue("Jan Kowalski")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Wyślij zgłoszenie" }));

    expect(await screen.findByText("Zgłoszenie zostało wysłane.")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/promotors/groups/group-1/requests",
      expect.objectContaining({ body: JSON.stringify({ promotorId: "promotor-2" }) }),
    );
  });

  it("shows the backend message when sending fails", async () => {
    mockApi([[]], response({ message: "Grupa ma już oczekujące zgłoszenie." }, false));

    render(<PromotorApplications {...props} />);
    fireEvent.click(await screen.findByRole("button", { name: "Utwórz zgłoszenie" }));
    await choosePromotor();
    typeTopic();
    fireEvent.click(screen.getByRole("button", { name: "Wyślij zgłoszenie" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Grupa ma już oczekujące zgłoszenie.",
    );
  });

  it("previews a rejected application and allows resending", async () => {
    mockApi([[{ ...pending, status: "REJECTED" }]]);

    render(<PromotorApplications {...props} />);
    fireEvent.click(await screen.findByRole("button", { name: /Podgląd zgłoszenia/ }));
    expect(screen.getByRole("heading", { name: "Podgląd zgłoszenia" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Wyślij zgłoszenie ponownie" }));

    expect(await screen.findByRole("combobox", { name: "Promotor" })).toHaveValue(
      "promotor-1",
    );
    fireEvent.click(screen.getByRole("button", { name: "Wróć do listy" }));
    expect(screen.getByRole("heading", { name: "Zgłoszenia grupy" })).toBeInTheDocument();
  });

  it("saves a draft, sends it later and removes it", async () => {
    mockApi([[]]);

    render(<PromotorApplications {...props} />);
    fireEvent.click(await screen.findByRole("button", { name: "Utwórz zgłoszenie" }));
    await screen.findByRole("combobox", { name: "Promotor" });
    typeTopic();
    fireEvent.click(screen.getByRole("button", { name: "Utwórz zgłoszenie" }));

    expect(screen.getByText("Szkic")).toBeInTheDocument();
    expect(screen.getByText("Nie wybrano")).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ method: "POST" }),
    );

    fireEvent.click(screen.getByRole("button", { name: /Edytuj lub wyślij szkic/ }));
    expect(screen.getByLabelText("Temat")).toHaveValue("System rezerwacji sal");
    await choosePromotor();
    fireEvent.click(screen.getByRole("button", { name: "Wyślij zgłoszenie" }));

    expect(await screen.findByText("Zgłoszenie zostało wysłane.")).toBeInTheDocument();
    expect(screen.queryByText("Szkic")).not.toBeInTheDocument();
  });

  it("deletes a draft", async () => {
    window.localStorage.setItem(
      "pri:promotor-drafts:group-1",
      JSON.stringify([{ id: "d1", topic: "Temat A", promotorId: "", promotorName: "" }]),
    );
    mockApi([[]]);

    render(<PromotorApplications {...props} />);
    fireEvent.click(await screen.findByRole("button", { name: "Usuń szkic: Temat A" }));

    expect(screen.queryByText("Szkic")).not.toBeInTheDocument();
  });

  it("shows an error and retries", async () => {
    fetchMock
      .mockResolvedValueOnce(response(null, false))
      .mockResolvedValueOnce(response([]));

    render(<PromotorApplications {...props} />);
    fireEvent.click(await screen.findByRole("button", { name: "Spróbuj ponownie" }));

    expect(
      await screen.findByText("Nie wysłano jeszcze żadnych zgłoszeń."),
    ).toBeInTheDocument();
  });
});
