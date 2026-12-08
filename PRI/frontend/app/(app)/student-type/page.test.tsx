import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import StudentTypePage from "./page";

const mockRouter = { replace: jest.fn() };
jest.mock("next/navigation", () => ({
  useRouter: () => mockRouter,
}));

const fetchMock = jest.fn();

function response(body: unknown, ok = true): Response {
  return { ok, json: () => Promise.resolve(body) } as Response;
}

beforeEach(() => {
  mockRouter.replace.mockReset();
  fetchMock.mockReset();
  global.fetch = fetchMock as unknown as typeof fetch;
});

describe("StudentTypePage", () => {
  it("shows the warning and Anuluj returns to the choices without saving", () => {
    render(<StudentTypePage />);

    fireEvent.click(screen.getByLabelText("Student dzienny"));
    fireEvent.click(screen.getByRole("button", { name: "Dalej" }));

    expect(
      screen.getByText(
        "Czy jesteś pewny że to dobry wybór? Aby go zmienić w przyszłości, potrzebne będzie zgłoszenie do admina.",
      ),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Anuluj" }));

    expect(screen.getByLabelText("Student dzienny")).toBeChecked();
    expect(screen.getByRole("button", { name: "Dalej" })).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("saves after confirmation and returns to the dashboard", async () => {
    fetchMock.mockResolvedValue(response({ studentType: "ZAOCZNY" }));
    render(<StudentTypePage />);

    fireEvent.click(screen.getByLabelText("Student zaoczny"));
    fireEvent.click(screen.getByRole("button", { name: "Dalej" }));
    fireEvent.click(screen.getByRole("button", { name: "Kontynuuj" }));

    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith("/api/auth/me/student-type", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentType: "ZAOCZNY" }),
      }),
    );
    await waitFor(() =>
      expect(mockRouter.replace).toHaveBeenCalledWith("/dashboard"),
    );
  });

  it("shows save errors without leaving confirmation", async () => {
    fetchMock.mockResolvedValue(
      response({ message: "Tryb studiów został już wybrany." }, false),
    );
    render(<StudentTypePage />);

    fireEvent.click(screen.getByLabelText("Student dzienny"));
    fireEvent.click(screen.getByRole("button", { name: "Dalej" }));
    fireEvent.click(screen.getByRole("button", { name: "Kontynuuj" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Tryb studiów został już wybrany.",
    );
    expect(mockRouter.replace).not.toHaveBeenCalled();
  });
});
