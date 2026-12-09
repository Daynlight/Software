<<<<<<< HEAD
import { fireEvent, render, screen } from "@testing-library/react";
import ProfileForm from "./ProfileForm";
=======
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import ProfileForm from './ProfileForm'
>>>>>>> dev

const push = jest.fn()

jest.mock('next/navigation', () => ({
  useRouter: () => ({ push }),
}))

beforeEach(() => {
  push.mockReset()
})

const user = {
  firstName: "Jan",
  lastName: "Kowalski",
  indexNumber: "S12345",
  email: "jan.kowalski@example.com",
  photoUrl: "https://example.com/photo.jpg",
  studentType: "DZIENNY" as const,
  about: "",
  skills: "",
};

function submit() {
  fireEvent.submit(
    screen.getByRole("button", { name: "Zapisz profil" }).closest("form")!,
  );
}

describe("ProfileForm", () => {
  it("shows the user data and the empty editable fields", () => {
    render(<ProfileForm user={user} />);

    expect(screen.getByText("Jan")).toBeInTheDocument();
    expect(screen.getByText("Kowalski")).toBeInTheDocument();
    expect(screen.getByText("Numer albumu")).toBeInTheDocument();
    expect(screen.getByText("S12345")).toBeInTheDocument();
    expect(screen.getByText("E-mail")).toBeInTheDocument();
    expect(screen.getByText("jan.kowalski@example.com")).toBeInTheDocument();
    expect(screen.getByText("Tryb studiów")).toBeInTheDocument();
    expect(screen.getByText("Student dzienny")).toBeInTheDocument();
    expect(screen.queryByText("Numer USOS")).not.toBeInTheDocument();
    expect(screen.queryByText("123456")).not.toBeInTheDocument();
    expect(
      screen.getByRole("img", { name: "Zdjęcie profilowe" }),
    ).toHaveAttribute("src", "https://example.com/photo.jpg");
    expect(screen.getByLabelText("O mnie")).toHaveValue("");
    expect(screen.getByLabelText("Umiejętności")).toHaveValue("");
  });

  it("keeps edits in the form", () => {
    render(<ProfileForm user={user} />);

    fireEvent.change(screen.getByLabelText("O mnie"), {
      target: { value: "Nowy opis" },
    });
    fireEvent.change(screen.getByLabelText("Umiejętności"), {
      target: { value: "TypeScript, React" },
    });

    expect(screen.getByLabelText("O mnie")).toHaveValue("Nowy opis");
    expect(screen.getByLabelText("Umiejętności")).toHaveValue(
      "TypeScript, React",
    );
  });

<<<<<<< HEAD
  it("confirms a local save and resets the confirmation after an edit", () => {
    render(<ProfileForm user={user} />);

    submit();

    expect(screen.getByRole("status")).toHaveTextContent(
      "Dane nie zostały jeszcze wysłane na serwer (backend w przygotowaniu).",
    );

    fireEvent.change(screen.getByLabelText("O mnie"), {
      target: { value: "Inny opis" },
    });

    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });
=======
  it('saves the profile and goes back to the dashboard', async () => {
    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ about: 'Nowy opis', skills: 'React' }),
    })
    global.fetch = fetchMock as unknown as typeof fetch
    render(<ProfileForm user={user} />)

    fireEvent.change(screen.getByLabelText('O mnie'), {
      target: { value: 'Nowy opis' },
    })
    fireEvent.change(screen.getByLabelText('Umiejętności'), {
      target: { value: 'React' },
    })
    submit()

    await waitFor(() => expect(push).toHaveBeenCalledWith('/dashboard'))
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/profile',
      expect.objectContaining({
        method: 'PATCH',
        body: JSON.stringify({ about: 'Nowy opis', skills: 'React' }),
      }),
    )
  })

  it('reports a failed save and keeps the typed text', async () => {
    global.fetch = jest
      .fn()
      .mockResolvedValue({ ok: false }) as unknown as typeof fetch
    render(<ProfileForm user={user} />)

    fireEvent.change(screen.getByLabelText('O mnie'), {
      target: { value: 'Nowy opis' },
    })
    submit()

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Nie udało się zapisać profilu.',
    )
    expect(screen.getByLabelText('O mnie')).toHaveValue('Nowy opis')
    expect(push).not.toHaveBeenCalled()
  })
>>>>>>> dev

  it("links back to the dashboard", () => {
    render(<ProfileForm user={user} />);

    expect(screen.getByRole("link", { name: "Anuluj" })).toHaveAttribute(
      "href",
      "/dashboard",
    );
  });

  it("shows a placeholder when the user has no photo", () => {
    render(<ProfileForm user={{ ...user, photoUrl: null }} />);

    expect(screen.getByText("Zdjęcie")).toBeInTheDocument();
    expect(
      screen.queryByRole("img", { name: "Zdjęcie profilowe" }),
    ).not.toBeInTheDocument();
  });

  it("shows a fallback when the email is missing", () => {
    render(<ProfileForm user={{ ...user, email: null }} />);

    expect(screen.getByText("Brak danych")).toBeInTheDocument();
  });
});
