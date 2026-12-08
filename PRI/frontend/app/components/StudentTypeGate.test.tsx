import { render, screen, waitFor } from "@testing-library/react";
import StudentTypeGate from "./StudentTypeGate";
import { fetchCurrentUser } from "../lib/session-client";

let mockPathname = "/dashboard";
const mockRouter = { replace: jest.fn() };
jest.mock("next/navigation", () => ({
  usePathname: () => mockPathname,
  useRouter: () => mockRouter,
}));
jest.mock("../lib/session-client", () => ({
  fetchCurrentUser: jest.fn(),
}));

const fetchCurrentUserMock = jest.mocked(fetchCurrentUser);

const student = {
  id: "student-1",
  firstName: "Anna",
  lastName: "Nowak",
  studentNumber: "S1",
  email: "anna@example.edu",
  photoUrl: null,
  role: "STUDENT" as const,
};

beforeEach(() => {
  mockPathname = "/dashboard";
  mockRouter.replace.mockReset();
  fetchCurrentUserMock.mockReset();
});

describe("StudentTypeGate", () => {
  it("redirects a student without a saved choice to the selection page", async () => {
    fetchCurrentUserMock.mockResolvedValue(student);

    render(
      <StudentTypeGate>
        <p>dashboard content</p>
      </StudentTypeGate>,
    );

    await waitFor(() =>
      expect(mockRouter.replace).toHaveBeenCalledWith("/student-type"),
    );
    expect(screen.queryByText("dashboard content")).not.toBeInTheDocument();
  });

  it("allows an unconfigured student to open the selection page", async () => {
    mockPathname = "/student-type";
    fetchCurrentUserMock.mockResolvedValue(student);

    render(
      <StudentTypeGate>
        <p>selection content</p>
      </StudentTypeGate>,
    );

    expect(await screen.findByText("selection content")).toBeInTheDocument();
    expect(mockRouter.replace).not.toHaveBeenCalled();
  });

  it("sends a student with a saved choice away from the selection page", async () => {
    mockPathname = "/student-type";
    fetchCurrentUserMock.mockResolvedValue({
      ...student,
      studentType: "DZIENNY",
    });

    render(
      <StudentTypeGate>
        <p>selection content</p>
      </StudentTypeGate>,
    );

    await waitFor(() =>
      expect(mockRouter.replace).toHaveBeenCalledWith("/dashboard"),
    );
    expect(screen.queryByText("selection content")).not.toBeInTheDocument();
  });

  it("does not require a study type from promotors", async () => {
    fetchCurrentUserMock.mockResolvedValue({
      ...student,
      role: "PROMOTOR",
    });

    render(
      <StudentTypeGate>
        <p>dashboard content</p>
      </StudentTypeGate>,
    );

    expect(await screen.findByText("dashboard content")).toBeInTheDocument();
    expect(mockRouter.replace).not.toHaveBeenCalled();
  });

  it("redirects unauthenticated visitors to login", async () => {
    fetchCurrentUserMock.mockResolvedValue(null);

    render(
      <StudentTypeGate>
        <p>private content</p>
      </StudentTypeGate>,
    );

    await waitFor(() =>
      expect(mockRouter.replace).toHaveBeenCalledWith("/login"),
    );
    expect(screen.queryByText("private content")).not.toBeInTheDocument();
  });
});
