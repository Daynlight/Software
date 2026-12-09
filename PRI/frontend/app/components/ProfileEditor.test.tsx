<<<<<<< HEAD
import { render, screen, waitFor } from "@testing-library/react";
import ProfileEditor from "./ProfileEditor";
=======
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import ProfileEditor from './ProfileEditor'
>>>>>>> dev

jest.mock("next/navigation", () => {
  const router = { replace: jest.fn() };
  return { useRouter: () => router, __router: router };
});

const router = (
  jest.requireMock("next/navigation") as { __router: { replace: jest.Mock } }
).__router;
const fetchMock = jest.fn();

function response(body: unknown, ok = true): Response {
  return { ok, json: () => Promise.resolve(body) } as Response;
}

const user = {
  id: "123456",
  firstName: "Jan",
  lastName: "Kowalski",
  studentNumber: "S12345",
  email: "jan.kowalski@example.com",
  photoUrl: "https://example.com/photo.jpg",
  studentType: "ZAOCZNY" as const,
};

beforeEach(() => {
  router.replace.mockReset();
  fetchMock.mockReset();
  global.fetch = fetchMock as unknown as typeof fetch;
});

describe("ProfileEditor", () => {
  it("shows a loading state while the session is checked", () => {
    fetchMock.mockReturnValue(new Promise(() => {}));

    render(<ProfileEditor />);

    expect(screen.getByText("Sprawdzanie sesji…")).toBeInTheDocument();
  });

  it("renders the profile form with the logged-in user", async () => {
    fetchMock.mockResolvedValue(response(user));

    render(<ProfileEditor />);

    expect(await screen.findByText("Jan")).toBeInTheDocument();
    expect(screen.getByText("Kowalski")).toBeInTheDocument();
    expect(screen.getByText("Numer albumu")).toBeInTheDocument();
    expect(screen.getByText("S12345")).toBeInTheDocument();
    expect(screen.getByText("Student zaoczny")).toBeInTheDocument();
    expect(screen.queryByText("Numer USOS")).not.toBeInTheDocument();
    expect(
      screen.getByRole("img", { name: "Zdjęcie profilowe" }),
    ).toHaveAttribute("src", "https://example.com/photo.jpg");
    expect(screen.queryByText("Anna Kowalska")).not.toBeInTheDocument();
  });

<<<<<<< HEAD
  it("redirects anonymous visitors to the login page", async () => {
    fetchMock.mockResolvedValue(response(null, false));
=======
  it('fills the form with the saved profile', async () => {
    fetchMock.mockImplementation((url: string) =>
      Promise.resolve(
        response(
          url === '/api/profile' ? { about: 'Zapisany opis', skills: 'SQL' } : user,
        ),
      ),
    )

    render(<ProfileEditor />)

    expect(await screen.findByLabelText('O mnie')).toHaveValue('Zapisany opis')
    expect(screen.getByLabelText('Umiejętności')).toHaveValue('SQL')
  })

  it('offers a retry when the profile cannot be loaded', async () => {
    let profileCalls = 0
    fetchMock.mockImplementation((url: string) => {
      if (url !== '/api/profile') return Promise.resolve(response(user))
      profileCalls += 1
      return Promise.resolve(response({ about: '', skills: '' }, profileCalls > 1))
    })

    render(<ProfileEditor />)
    fireEvent.click(await screen.findByRole('button', { name: 'Spróbuj ponownie' }))

    expect(await screen.findByLabelText('O mnie')).toHaveValue('')
  })

  it('redirects anonymous visitors to the login page', async () => {
    fetchMock.mockResolvedValue(response(null, false))
>>>>>>> dev

    render(<ProfileEditor />);

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/login"));
  });

  it("falls back when USOS exposes no index number or photo", async () => {
    fetchMock.mockResolvedValue(
      response({ ...user, studentNumber: null, photoUrl: null }),
    );

    render(<ProfileEditor />);

    expect(await screen.findByText("Jan")).toBeInTheDocument();
    expect(screen.getByText("—")).toBeInTheDocument();
    expect(screen.getByText("Zdjęcie")).toBeInTheDocument();
  });
});
