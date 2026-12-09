export type Profile = {
  about: string;
  skills: string;
};

async function request(init?: RequestInit): Promise<Profile> {
  const response = await fetch("/api/profile", {
    credentials: "same-origin",
    ...init,
  });

  if (!response.ok) {
    throw new Error("profile request failed");
  }

  const body = (await response.json()) as Partial<Profile>;

  return { about: body.about ?? "", skills: body.skills ?? "" };
}

export function fetchProfile(): Promise<Profile> {
  return request();
}

export function saveProfile(profile: Profile): Promise<Profile> {
  return request({
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(profile),
  });
}