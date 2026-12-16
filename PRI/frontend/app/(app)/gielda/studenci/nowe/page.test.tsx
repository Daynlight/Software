import { render, screen } from "@testing-library/react";
import { useMyGroup } from "../../../../lib/use-my-group";
import { useProfile } from "../../../../lib/use-profile";
import { useSessionUser } from "../../../../lib/use-session-user";
import NewStudentAdPage from "./page";

jest.mock("../../../../lib/use-session-user", () => ({ useSessionUser: jest.fn() }));
jest.mock("../../../../lib/use-my-group", () => ({ useMyGroup: jest.fn() }));
jest.mock("../../../../lib/use-profile", () => ({ useProfile: jest.fn() }));
jest.mock("../../../../components/groups/StudentAdForm", () => ({
  __esModule: true,
  default: ({ initial }: { initial: { about: string; skills: string } }) => (
    <div>formularz: {initial.about}|{initial.skills}</div>
  ),
}));

const sessionMock = useSessionUser as jest.Mock;
const groupMock = useMyGroup as jest.Mock;
const profileMock = useProfile as jest.Mock;

const student = {
  id: "user-1",
  firstName: "Jan",
  lastName: "Kowalski",
  studentNumber: "S1",
  email: null,
  photoUrl: null,
  role: "STUDENT" as const,
};

describe("NewStudentAdPage", () => {
  beforeEach(() => {
    sessionMock.mockReturnValue(student);
    groupMock.mockReturnValue({ status: "ready", group: null });
    profileMock.mockReturnValue({ profile: { about: "Opis", skills: "SQL" }, failed: false });
  });

  it("waits for the session", () => {
    sessionMock.mockReturnValue(null);
    render(<NewStudentAdPage />);
    expect(screen.getByText("Sprawdzanie sesji…")).toBeInTheDocument();
  });

  it("blocks users without the student role", () => {
    sessionMock.mockReturnValue({ ...student, role: "PROMOTOR" });
    render(<NewStudentAdPage />);
    expect(screen.getByText(/Ogłoszenia mogą publikować tylko studenci/)).toBeInTheDocument();
  });

  it("waits for the group check", () => {
    groupMock.mockReturnValue({ status: "loading", group: null });
    render(<NewStudentAdPage />);
    expect(screen.getByText("Sprawdzanie Twojej grupy…")).toBeInTheDocument();
  });

  it("blocks students who already have a group", () => {
    groupMock.mockReturnValue({ status: "ready", group: { id: "g1" } });
    render(<NewStudentAdPage />);
    expect(screen.getByText(/Masz już grupę/)).toBeInTheDocument();
  });

  it("waits for the profile", () => {
    profileMock.mockReturnValue({ profile: null, failed: false });
    render(<NewStudentAdPage />);
    expect(screen.getByText("Pobieranie profilu…")).toBeInTheDocument();
  });

  it("prefills the form from the profile", () => {
    render(<NewStudentAdPage />);
    expect(screen.getByText("formularz: Opis|SQL")).toBeInTheDocument();
  });

  it("shows an empty form when the profile failed to load", () => {
    profileMock.mockReturnValue({ profile: null, failed: true });
    render(<NewStudentAdPage />);
    expect(screen.getByText("formularz: |")).toBeInTheDocument();
  });
});
