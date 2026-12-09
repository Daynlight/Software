import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { GroupSummary, updateGroup } from "../../lib/groups-client";
import GroupEditForm from "./GroupEditForm";

jest.mock("../../lib/groups-client", () => ({
  updateGroup: jest.fn(),
}));

const updateGroupMock = updateGroup as jest.MockedFunction<typeof updateGroup>;

function group(): GroupSummary {
  return {
    id: "group-1",
    name: "Zespół A",
    description: "Opis projektu inżynierskiego",
    isListed: true,
    isLocked: false,
    leader: { id: "leader-1", firstName: "Jan", lastName: "Kowalski" },
    memberCount: 3,
    maxMembers: 6,
    recommendedMembers: 5,
    freeSlots: 3,
    isFull: false,
    isLarge: false,
    createdAt: "2026-11-23T10:00:00.000Z",
    isMember: true,
    myRequestStatus: "ACCEPTED",
    academicMinMembers: 1,
    academicMaxMembers: 6,
    groupMaxMembers: null,
  };
}

beforeEach(() => {
  updateGroupMock.mockReset();
});

describe("GroupEditForm", () => {
  it("saves edited name and description", async () => {
    const onUpdated = jest.fn();
    const updated = { ...group(), name: "Nowa nazwa" };
    updateGroupMock.mockResolvedValue(updated);
    render(
      <GroupEditForm
        group={group()}
        onCancel={jest.fn()}
        onUpdated={onUpdated}
      />,
    );

    fireEvent.change(screen.getByLabelText("Nazwa grupy"), {
      target: { value: "  Nowa nazwa  " },
    });
    fireEvent.change(screen.getByLabelText("Opis projektu"), {
      target: { value: "  Nowy opis projektu  " },
    });
    fireEvent.click(screen.getByRole("button", { name: "Zapisz zmiany" }));

    await waitFor(() => expect(onUpdated).toHaveBeenCalledWith(updated));
    expect(updateGroupMock).toHaveBeenCalledWith("group-1", {
      name: "Nowa nazwa",
      description: "Nowy opis projektu",
    });
  });

  it("validates name and description before saving", () => {
    render(
      <GroupEditForm
        group={group()}
        onCancel={jest.fn()}
        onUpdated={jest.fn()}
      />,
    );

    fireEvent.change(screen.getByLabelText("Nazwa grupy"), {
      target: { value: "x" },
    });
    fireEvent.change(screen.getByLabelText("Opis projektu"), {
      target: { value: "krótki" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Zapisz zmiany" }));

    expect(screen.getByText("Nazwa musi mieć co najmniej 3 znaki.")).toBeInTheDocument();
    expect(screen.getByText("Opis musi mieć co najmniej 10 znaków.")).toBeInTheDocument();
    expect(updateGroupMock).not.toHaveBeenCalled();
    expect(screen.getByLabelText("Nazwa grupy")).toHaveFocus();
  });

  it("focuses the description when only it is invalid", () => {
    render(
      <GroupEditForm
        group={group()}
        onCancel={jest.fn()}
        onUpdated={jest.fn()}
      />,
    );

    fireEvent.change(screen.getByLabelText("Opis projektu"), {
      target: { value: "krótki" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Zapisz zmiany" }));

    expect(screen.getByLabelText("Opis projektu")).toHaveFocus();
  });


  it("validates the group cap and focuses the cap field", () => {
    render(
      <GroupEditForm
        group={{ ...group(), academicMinMembers: 5 }}
        onCancel={jest.fn()}
        onUpdated={jest.fn()}
      />,
    );

    const cap = screen.getByLabelText("Maksymalna liczba członków grupy");

    fireEvent.change(cap, { target: { value: "" } });
    fireEvent.click(screen.getByRole("button", { name: "Zapisz zmiany" }));
    expect(screen.getByText(/Podaj maksymalną liczbę/)).toBeInTheDocument();
    expect(cap).toHaveFocus();

    fireEvent.change(cap, { target: { value: "3.5" } });
    fireEvent.click(screen.getByRole("button", { name: "Zapisz zmiany" }));
    expect(screen.getByText(/liczbą całkowitą/)).toBeInTheDocument();

    fireEvent.change(cap, { target: { value: "2" } });
    fireEvent.click(screen.getByRole("button", { name: "Zapisz zmiany" }));
    expect(screen.getByText(/obecna liczba członków/)).toBeInTheDocument();

    fireEvent.change(cap, { target: { value: "4" } });
    fireEvent.click(screen.getByRole("button", { name: "Zapisz zmiany" }));
    expect(screen.getByText(/minimum roku akademickiego/)).toBeInTheDocument();

    fireEvent.change(cap, { target: { value: "7" } });
    fireEvent.click(screen.getByRole("button", { name: "Zapisz zmiany" }));
    expect(screen.getByText(/maksimum roku akademickiego/)).toBeInTheDocument();
    expect(updateGroupMock).not.toHaveBeenCalled();
  });

  it("sends a changed cap and clears it at the academic maximum", async () => {
    updateGroupMock.mockResolvedValue(group());
    const { rerender } = render(
      <GroupEditForm
        group={{ ...group(), groupMaxMembers: 4, maxMembers: 4 }}
        onCancel={jest.fn()}
        onUpdated={jest.fn()}
      />,
    );

    fireEvent.change(screen.getByLabelText("Maksymalna liczba członków grupy"), {
      target: { value: "5" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Zapisz zmiany" }));
    await waitFor(() =>
      expect(updateGroupMock).toHaveBeenLastCalledWith(
        "group-1",
        expect.objectContaining({ maxMembers: 5 }),
      ),
    );

    rerender(
      <GroupEditForm
        group={{ ...group(), groupMaxMembers: 4, maxMembers: 4 }}
        onCancel={jest.fn()}
        onUpdated={jest.fn()}
      />,
    );
    fireEvent.change(screen.getByLabelText("Maksymalna liczba członków grupy"), {
      target: { value: "6" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Zapisz zmiany" }));
    await waitFor(() =>
      expect(updateGroupMock).toHaveBeenLastCalledWith(
        "group-1",
        expect.objectContaining({ maxMembers: null }),
      ),
    );
  });


  it("uses defaults when academic limits are absent", () => {
    render(
      <GroupEditForm
        group={{
          ...group(),
          academicMinMembers: undefined,
          academicMaxMembers: undefined,
        }}
        onCancel={jest.fn()}
        onUpdated={jest.fn()}
      />,
    );

    expect(screen.getByText(/Limit roku akademickiego/)).toBeInTheDocument();
  });

  it("shows API and fallback errors", async () => {
    updateGroupMock.mockRejectedValueOnce(new Error("Brak uprawnień"));
    const { rerender } = render(
      <GroupEditForm
        group={group()}
        onCancel={jest.fn()}
        onUpdated={jest.fn()}
      />,
    );
    fireEvent.change(screen.getByLabelText("Nazwa grupy"), {
      target: { value: "Nowa nazwa" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Zapisz zmiany" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Brak uprawnień");

    updateGroupMock.mockRejectedValueOnce("boom");
    rerender(
      <GroupEditForm
        group={group()}
        onCancel={jest.fn()}
        onUpdated={jest.fn()}
      />,
    );
    fireEvent.change(screen.getByLabelText("Nazwa grupy"), {
      target: { value: "Inna nazwa" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Zapisz zmiany" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Nie udało się zapisać zmian. Spróbuj ponownie.",
    );
  });

  it("shows the submitting state and cancels", async () => {
    updateGroupMock.mockReturnValue(new Promise(() => {}));
    const onCancel = jest.fn();
    render(
      <GroupEditForm
        group={group()}
        onCancel={onCancel}
        onUpdated={jest.fn()}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Zapisz zmiany" }));
    expect(screen.getByRole("button", { name: "Zapisywanie…" })).toBeDisabled();

    fireEvent.click(screen.getByRole("button", { name: "Anuluj" }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});
