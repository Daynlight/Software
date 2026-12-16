import {fetchStudentAds, publishStudentAd, withdrawStudentAd, inviteStudent, respondToInvitation} from "./student-ads-client";

describe("student ads client", () => {
  const original = global.fetch;
  const http = jest.fn();
  beforeEach(() => {
    global.fetch = http.mockReset();
  });
  afterEach(() => { global.fetch = original; });

  it("encodes search and skill", async () => {
    http.mockResolvedValue({ok:true,status:200,json:async()=>[]});
    expect(await fetchStudentAds({search:"Jan Kot",skill:"C++"})).toEqual([]);
    expect(http).toHaveBeenCalledWith("/api/student-ads?search=Jan+Kot&skill=C%2B%2B",expect.objectContaining({credentials:"same-origin"}));
  });

  it("publishes only ad fields and withdraws by session", async () => {
    const input={about:"Szukam grupy",skills:"SQL",interests:""};
    http.mockResolvedValue({ok:true,status:204});
    await publishStudentAd(input);
    expect(http).toHaveBeenCalledWith("/api/student-ads/me",expect.objectContaining({method:"PUT",body:JSON.stringify(input)}));
    await withdrawStudentAd();
    expect(http).toHaveBeenLastCalledWith("/api/student-ads/me",expect.objectContaining({method:"DELETE"}));
  });

  it("sends a group invitation",async()=>{
    http.mockResolvedValue({ok:true,status:204});
    await inviteStudent("a","g");
    expect(http).toHaveBeenCalledWith("/api/student-ads/a/invitations/g",expect.objectContaining({method:"PUT"}));
  });

  it("accepts and rejects an invitation",async()=>{
    http.mockResolvedValue({ok:true,status:204});
    await respondToInvitation("a","g","accept");
    expect(http).toHaveBeenLastCalledWith("/api/student-ads/a/invitations/g/accept",expect.objectContaining({method:"POST"}));
    await respondToInvitation("a","g","reject");
    expect(http).toHaveBeenLastCalledWith("/api/student-ads/a/invitations/g",expect.objectContaining({method:"DELETE"}));
  });
});
