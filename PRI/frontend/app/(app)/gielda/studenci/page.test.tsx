import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useMyGroup } from "../../../lib/use-my-group";
import { useSessionUser } from "../../../lib/use-session-user";
import {
  fetchStudentAds,
  inviteStudent,
  respondToInvitation,
  withdrawStudentAd,
} from "../../../lib/student-ads-client";
import StudentAdsPage from "./page";

jest.mock("../../../lib/use-session-user", () => ({ useSessionUser: jest.fn() }));
jest.mock("../../../lib/use-my-group", () => ({ useMyGroup: jest.fn() }));

jest.mock("../../../lib/student-ads-client");
const load = jest.mocked(fetchStudentAds);
const ads = Array.from({length:4}, (_, i) => ({
  id: String(i), userId: "other-" + i, firstName: "Jan", lastName: String(i),
  about: "Szukam grupy", skills:"SQL", interests:"", invitations:[], invited:false
}));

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
    load.mockReset().mockResolvedValue(ads);
    sessionMock.mockReturnValue(student);
    groupMock.mockReturnValue({ status: "ready", group: null });
  });

  it("reports load errors", async () => {
    load.mockRejectedValueOnce(new Error());
    render(<StudentAdsPage />);
    expect(await screen.findByRole("alert")).toHaveTextContent("pobrać");
  });

  it("ignores failures after unmount", async () => {
    load.mockRejectedValueOnce(new Error());
    render(<StudentAdsPage />).unmount();
    await Promise.resolve();
  });

  const ownAd = {...ads[0], userId:student.id, invitations:[{groupId:"g1",name:"Alpha"}]};

  it("accepts an invitation and refreshes membership", async () => {
    const refresh = jest.fn();
    groupMock.mockReturnValue({status:"ready",group:null,refresh});
    load.mockResolvedValueOnce([ownAd]);
    render(<StudentAdsPage />);
    fireEvent.click(await screen.findByText("Zaakceptuj"));
    expect(await screen.findByText(/Zaproszenie przyjęte/)).toBeInTheDocument();
    expect(respondToInvitation).toHaveBeenCalledWith("0","g1","accept");
    expect(refresh).toHaveBeenCalled();
    expect(screen.queryByText("Alpha")).not.toBeInTheDocument();
  });

  it("rejects without withdrawing", async () => {
    load.mockResolvedValueOnce([ownAd]).mockResolvedValueOnce([{...ownAd,invitations:[]}]);
    render(<StudentAdsPage />);
    fireEvent.click(await screen.findByText("Odrzuć"));
    expect(await screen.findByText("Zaproszenie odrzucone.")).toBeInTheDocument();
    expect(respondToInvitation).toHaveBeenCalledWith("0","g1","reject");
    expect(await screen.findByText("Twoje ogłoszenie")).toBeInTheDocument();
    expect(screen.queryByText("Alpha")).not.toBeInTheDocument();
  });

  it.each([[new Error("Grupa pełna"),"Grupa pełna"],[null,"Nie udało się odpowiedzieć na zaproszenie."]] as const)(
    "allows retry after %s", async (error, message) => {
      load.mockResolvedValueOnce([ownAd]);
      jest.mocked(respondToInvitation).mockRejectedValueOnce(error);
      render(<StudentAdsPage />);
      fireEvent.click(await screen.findByText("Zaakceptuj"));
      expect(await screen.findByRole("alert")).toHaveTextContent(message);
      expect(screen.getByText("Odrzuć")).toBeEnabled();
    });

  it("keeps the ad when withdrawal fails", async () => {
    load.mockResolvedValueOnce([ownAd]);
    jest.mocked(withdrawStudentAd).mockRejectedValueOnce(new Error());
    render(<StudentAdsPage />);
    expect(await screen.findByText("Alpha")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button",{name:"Wycofaj ogłoszenie"}));
    expect(await screen.findByRole("alert")).toHaveTextContent("wycofać");
  });

  it("reports an invitation failure",async()=>{
    groupMock.mockReturnValue({status:"ready",group:leaderGroup});
    jest.mocked(inviteStudent).mockRejectedValueOnce(new Error());
    render(<StudentAdsPage />);
    fireEvent.click((await screen.findAllByRole("button",{name:"Zaproś do grupy"}))[0]);
    expect(await screen.findByRole("alert")).toHaveTextContent("wysłać");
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

    load.mockResolvedValueOnce(ads.slice(0,1));
    fireEvent.change(screen.getByLabelText("Szukaj"), { target: { value: "bartek" } });
    fireEvent.click(screen.getByRole("button", { name: "Filtruj" }));

    expect(await screen.findByText("Liczba ogłoszeń: 1")).toBeInTheDocument();
  });

  it("filters by skill and shows the empty state", async () => {
    render(<StudentAdsPage />);
    await screen.findByText("Liczba ogłoszeń: 4");

    load.mockResolvedValueOnce(ads.slice(0,1)).mockResolvedValueOnce([]);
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
    load.mockResolvedValueOnce([{...ads[0],userId:student.id}]);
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

    load.mockResolvedValueOnce([{...ads[0], invited:true}, ...ads.slice(1)]);
    fireEvent.click(screen.getAllByRole("button", { name: "Zaproś do grupy" })[0]);

    expect(await screen.findByText("Zaproszenie wysłane")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Zaproś do grupy" })).toHaveLength(3);
  });

  it("does not offer invitations for a full group", async () => {
    groupMock.mockReturnValue({ status: "ready", group: { ...leaderGroup, isFull: true } });
    render(<StudentAdsPage />);
    await screen.findByText("Liczba ogłoszeń: 4");
    expect(screen.queryByRole("button", { name: "Zaproś do grupy" })).not.toBeInTheDocument();
  });
});
