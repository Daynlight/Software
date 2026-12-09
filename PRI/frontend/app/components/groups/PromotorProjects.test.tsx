import { fireEvent, render, screen } from "@testing-library/react";
import PromotorProjects from "./PromotorProjects";

jest.mock("./PromotorGroupPreview", () => ({
  __esModule: true,
  default: ({ groupId }: { groupId: string }) => <p>preview:{groupId}</p>,
}));

const fetchMock = jest.fn();

function response(body: unknown, ok = true): Response {
  return { ok, status: ok ? 200 : 500, json: () => Promise.resolve(body) } as Response;
}

const project = {
  id: "request-1",
  groupId: "group-1",
  groupName: "Zespół A",
  status: "ACCEPTED",
  createdAt: "2026-11-02T10:00:00.000Z",
};

function mockApi(projects: unknown[]) {
  fetchMock.mockImplementation((url: string) =>
    Promise.resolve(
      response(
        url.endsWith("/me/capacity")
          ? { maxProjects: 2, acceptedProjects: 1 }
          : projects,
      ),
    ),
  );
}

beforeEach(() => {
  fetchMock.mockReset();
  global.fetch = fetchMock as unknown as typeof fetch;
});

describe("PromotorProjects", () => {
  it("lists accepted groups and toggles details", async () => {
    mockApi([project]);

    render(<PromotorProjects />);
    fireEvent.click(
      await screen.findByRole("button", { name: "Pokaż szczegóły: Zespół A" }),
    );

    expect(screen.getByText("preview:group-1")).toBeInTheDocument();
    expect(await screen.findByText("Zaakceptowane projekty: 1 / 2")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/promotors/requests?status=ACCEPTED",
      expect.anything(),
    );
    fireEvent.click(screen.getByRole("button", { name: "Ukryj szczegóły: Zespół A" }));
    expect(screen.queryByText("preview:group-1")).not.toBeInTheDocument();
  });

  it("shows an empty state", async () => {
    mockApi([]);

    render(<PromotorProjects />);

    expect(
      await screen.findByRole("link", { name: "Przejdź do zgłoszeń" }),
    ).toHaveAttribute("href", "/zgloszenia");
  });

  it("shows an error and retries", async () => {
    let projectCalls = 0;
    fetchMock.mockImplementation((url: string) => {
      if (url.endsWith("/me/capacity")) {
        return Promise.resolve(response({ maxProjects: 0, acceptedProjects: 0 }));
      }

      projectCalls += 1;
      return Promise.resolve(
        projectCalls === 1 ? response(null, false) : response([]),
      );
    });

    render(<PromotorProjects />);
    fireEvent.click(await screen.findByRole("button", { name: "Spróbuj ponownie" }));

    expect(
      await screen.findByRole("link", { name: "Przejdź do zgłoszeń" }),
    ).toBeInTheDocument();
  });
});
