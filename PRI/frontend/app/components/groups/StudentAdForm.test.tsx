import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { publishStudentAd } from "../../lib/student-ads-client";
import StudentAdForm from "./StudentAdForm";

const mockPush = jest.fn();

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush }),
}));

jest.mock("../../lib/student-ads-client", () => ({
  publishStudentAd: jest.fn(),
}));

const publishMock = publishStudentAd as jest.Mock;

describe("StudentAdForm", () => {
  beforeEach(() => {
    mockPush.mockReset();
    publishMock.mockReset();
    publishMock.mockResolvedValue({});
  });

  it("allows retry after a failed request", async () => {
    publishMock.mockRejectedValueOnce(new Error());
    render(<StudentAdForm initial={{ about: "Szukam grupy", skills: "SQL" }} />);
    const button = screen.getByRole("button", { name: "Opublikuj ogłoszenie" });
    fireEvent.click(button);
    expect(await screen.findByText(/Nie udało się/)).toBeInTheDocument();
    expect(button).toBeEnabled();
    expect(mockPush).not.toHaveBeenCalled();
  });

  it("prefills the fields from the profile", () => {
    render(
      <StudentAdForm initial={{ about: "Opis z profilu", skills: "SQL" }} />,
    );

    expect(screen.getByLabelText("O mnie")).toHaveValue("Opis z profilu");
    expect(screen.getByLabelText("Umiejętności")).toHaveValue("SQL");
  });

  it("shows validation errors and does not publish", () => {
    render(<StudentAdForm initial={{ about: "", skills: "" }} />);

    fireEvent.click(screen.getByRole("button", { name: "Opublikuj ogłoszenie" }));

    expect(screen.getByText("Opis musi mieć co najmniej 10 znaków.")).toBeInTheDocument();
    expect(screen.getByText("Podaj przynajmniej jedną umiejętność.")).toBeInTheDocument();
    expect(publishMock).not.toHaveBeenCalled();
  });

  it("publishes the trimmed ad and returns to the list", async () => {
    render(<StudentAdForm initial={{ about: "", skills: "" }} />);

    fireEvent.change(screen.getByLabelText("O mnie"), {
      target: { value: "  Szukam grupy webowej  " },
    });
    fireEvent.change(screen.getByLabelText("Umiejętności"), {
      target: { value: " React " },
    });
    fireEvent.change(screen.getByLabelText("Zainteresowania (opcjonalnie)"), {
      target: { value: " gry " },
    });
    fireEvent.click(screen.getByRole("button", { name: "Opublikuj ogłoszenie" }));

    await waitFor(() => expect(mockPush).toHaveBeenCalledWith("/gielda/studenci"));
    expect(publishMock).toHaveBeenCalledWith({
      about: "Szukam grupy webowej",
      skills: "React",
      interests: "gry",
    });
  });
});
