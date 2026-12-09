import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import PromotorCapacitySettings from "./PromotorCapacitySettings";

const fetchMock = jest.fn();

function response(body: unknown, ok = true): Response {
  return {
    ok,
    status: ok ? 200 : 400,
    json: () => Promise.resolve(body),
  } as Response;
}

beforeEach(() => {
  fetchMock.mockReset();
  global.fetch = fetchMock as unknown as typeof fetch;
});

describe("PromotorCapacitySettings", () => {
  it("keeps the configured limit fixed while displaying accepted projects", async () => {
    fetchMock
      .mockResolvedValueOnce(response({ maxProjects: 0, acceptedProjects: 0 }))
      .mockResolvedValueOnce(response({ maxProjects: 2, acceptedProjects: 1 }));

    render(<PromotorCapacitySettings />);

    const limitInput = await screen.findByRole("spinbutton", {
      name: "Maksymalna liczba projektów",
    });
    expect(limitInput).toHaveValue(0);

    fireEvent.change(limitInput, { target: { value: "2" } });
    fireEvent.click(screen.getByRole("button", { name: "Zapisz limit" }));

    expect(
      await screen.findByText("Zaakceptowane projekty: 1 / 2"),
    ).toBeInTheDocument();
    expect(limitInput).toHaveValue(2);
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Limit projektów został zapisany.",
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      "/api/promotors/me/capacity",
      expect.objectContaining({
        method: "PATCH",
        body: JSON.stringify({ maxProjects: 2 }),
      }),
    );
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
  });
});
