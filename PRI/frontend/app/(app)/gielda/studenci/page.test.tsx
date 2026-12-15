import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useMyGroup } from "../../../lib/use-my-group";
import { useSessionUser } from "../../../lib/use-session-user";
import {
  publishStudentAd,
  withdrawStudentAd,
} from "../../../lib/student-ads-client";
import StudentAdsPage from "./page";

jest.mock("../../../lib/use-session-user", () => ({ useSessionUser: jest.fn() }));
jest.mock("../../../lib/use-my-group", () => ({ useMyGroup: jest.fn() }));

const sessionMock = useSessionUser as jest.Mock;
const groupMock = useMyGroup as jest.Mock;

const student = {
  id: "user-1",
  firstName: "Jan",
  lastName: "Kowalski",
  studentNumber: "S1",
  email: null,
  photoUrl: null,
  role: "STUDENT" as const,
};

const leaderGroup = {
  id: "g1",
  leader: { id: "user-1" },
  isFull: false,
  isLocked: false,
};

describe("StudentAdsPage", () => {
  beforeEach(() => {
    sessionMock.mockReturnValue(student);
    groupMock.mockReturnValue({ status: "ready", group: null });
  });

  afterEach(async () => {
    await withdrawStudentAd("user-1");
  });

  it("waits for the session", () => {
    sessionMock.mockReturnValue(null);
    render(<StudentAdsPage />);
    expect(screen.getByText("Sprawdzanie sesji…")).toBeInTheDocument();
  });

  it("lists the ads and lets a student without a group publish", async () => {
    render(<StudentAdsPage />);

    expect(await screen.findByText("Liczba ogłoszeń: 4")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Opublikuj ogłoszenie" })).toHaveAttribute(
      "href",
      "/gielda/studenci/nowe",
    );
    expect(screen.queryByRole("button", { name: "Zaproś do grupy" })).not.toBeInTheDocument();
  });

  it("hides publishing for users with a group or without the student role", async () => {
    groupMock.mockReturnValue({ status: "ready", group: { ...leaderGroup, leader: { id: "x" } } });
    render(<StudentAdsPage />);
    await screen.findByText("Liczba ogłoszeń: 4");
    expect(screen.queryByRole("link", { name: "Opublikuj ogłoszenie" })).not.toBeInTheDocument();
  });

  it("filters by search text", async () => {
    render(<StudentAdsPage />);
    await screen.findByText("Liczba ogłoszeń: 4");

    fireEvent.change(screen.getByLabelText("Szukaj"), { target: { value: "bartek" } });
    fireEvent.click(screen.getByRole("button", { name: "Filtruj" }));

    expect(await screen.findByText("Liczba ogłoszeń: 1")).toBeInTheDocument();
  });

  it("filters by skill and shows the empty state", async () => {
    render(<StudentAdsPage />);
    await screen.findByText("Liczba ogłoszeń: 4");

    fireEvent.change(screen.getByLabelText("Umiejętność"), { target: { value: "react" } });
    fireEvent.click(screen.getByRole("button", { name: "Filtruj" }));
    expect(await screen.findByText("Liczba ogłoszeń: 1")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Umiejętność"), { target: { value: "cobol" } });
    fireEvent.click(screen.getByRole("button", { name: "Filtruj" }));
    expect(await screen.findByText("Brak pasujących ogłoszeń.")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Wyczyść" }));
    expect(await screen.findByText("Liczba ogłoszeń: 4")).toBeInTheDocument();
  });

  it("lets the author withdraw their own ad", async () => {
    await publishStudentAd(
      { id: "user-1", firstName: "Jan", lastName: "Kowalski" },
      { about: "Szukam grupy webowej", skills: "Rust", interests: "" },
    );
    render(<StudentAdsPage />);

    expect(await screen.findByText("Twoje ogłoszenie")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Wycofaj ogłoszenie" }));

    await waitFor(() =>
      expect(screen.queryByText("Twoje ogłoszenie")).not.toBeInTheDocument(),
    );
    expect(await screen.findByText("Liczba ogłoszeń: 4")).toBeInTheDocument();
  });

  it("lets a leader with a free slot invite a student", async () => {
    groupMock.mockReturnValue({ status: "ready", group: leaderGroup });
    render(<StudentAdsPage />);
    await screen.findByText("Liczba ogłoszeń: 4");

    fireEvent.click(screen.getAllByRole("button", { name: "Zaproś do grupy" })[0]);

    expect(screen.getByText("Zaproszenie wysłane")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Zaproś do grupy" })).toHaveLength(3);
  });

  it("does not offer invitations for a full group", async () => {
    groupMock.mockReturnValue({ status: "ready", group: { ...leaderGroup, isFull: true } });
    render(<StudentAdsPage />);
    await screen.findByText("Liczba ogłoszeń: 4");
    expect(screen.queryByRole("button", { name: "Zaproś do grupy" })).not.toBeInTheDocument();
  });
});
