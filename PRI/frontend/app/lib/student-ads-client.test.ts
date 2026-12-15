import {
  fetchStudentAds,
  publishStudentAd,
  withdrawStudentAd,
} from "./student-ads-client";

const author = { id: "user-1", firstName: "Jan", lastName: "Kowalski" };
const input = { about: "Szukam grupy webowej", skills: "Rust", interests: "gry" };
const none = { search: "", skill: "" };

describe("student ads client", () => {
  afterEach(async () => {
    await withdrawStudentAd(author.id);
  });

  it("returns the sample ads without filters", async () => {
    expect(await fetchStudentAds(none)).toHaveLength(4);
  });

  it("filters by text and by skill", async () => {
    const byText = await fetchStudentAds({ search: "bartek", skill: "" });
    expect(byText.map((ad) => ad.firstName)).toEqual(["Bartek"]);

    const bySkill = await fetchStudentAds({ search: "", skill: " react " });
    expect(bySkill.map((ad) => ad.firstName)).toEqual(["Anna"]);
  });

  it("publishes one ad per student, newest first", async () => {
    await publishStudentAd(author, input);
    await publishStudentAd(author, { ...input, skills: "Go" });

    const ads = await fetchStudentAds(none);
    expect(ads).toHaveLength(5);
    expect(ads[0]).toMatchObject({ userId: "user-1", skills: "Go" });
  });

  it("withdraws only the given student's ad", async () => {
    await publishStudentAd(author, input);
    await withdrawStudentAd(author.id);

    expect(await fetchStudentAds(none)).toHaveLength(4);
  });
});
