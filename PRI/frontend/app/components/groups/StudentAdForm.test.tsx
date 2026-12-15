import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { publishStudentAd } from "../../lib/student-ads-client";
import StudentAdForm from "./StudentAdForm";

const push = jest.fn();

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push }),
}));

jest.mock("../../lib/student-ads-client", () => ({
  publishStudentAd: jest.fn(),
}));

const publishMock = publishStudentAd as jest.Mock;
const author = { id: "user-1", firstName: "Jan", lastName: "Kowalski" };

describe("StudentAdForm", () => {
  beforeEach(() => {
    push.mockReset();
    publishMock.mockReset();
    publishMock.mockResolvedValue({});
  });

  it("prefills the fields from the profile", () => {
    render(
      <StudentAdForm author={author} initial={{ about: "Opis z profilu", skills: "SQL" }} />,
    );

    expect(screen.getByLabelText("O mnie")).toHaveValue("Opis z profilu");
    expect(screen.getByLabelText("Umiejętności")).toHaveValue("SQL");
  });

  it("shows validation errors and does not publish", () => {
    render(<StudentAdForm author={author} initial={{ about: "", skills: "" }} />);

    fireEvent.click(screen.getByRole("button", { name: "Opublikuj ogłoszenie" }));

    expect(screen.getByText("Opis musi mieć co najmniej 10 znaków.")).toBeInTheDocument();
    expect(screen.getByText("Podaj przynajmniej jedną umiejętność.")).toBeInTheDocument();
    expect(publishMock).not.toHaveBeenCalled();
  });

  it("publishes the trimmed ad and returns to the list", async () => {
    render(<StudentAdForm author={author} initial={{ about: "", skills: "" }} />);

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

    await waitFor(() => expect(push).toHaveBeenCalledWith("/gielda/studenci"));
    expect(publishMock).toHaveBeenCalledWith(author, {
      about: "Szukam grupy webowej",
      skills: "React",
      interests: "gry",
    });
  });
});
