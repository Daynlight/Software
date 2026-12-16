import { apiFetch, buildQuery } from "./groups-client";

export type StudentAdInput = {
  about: string;
  skills: string;
  interests: string;
};

export type StudentAd = StudentAdInput & {
  id: string;
  userId: string;
  firstName: string;
  lastName: string;
};

export type ListedStudentAd = StudentAd & {
  invited: boolean;
  invitations: { groupId: string; name: string }[];
};

export type StudentAdFilters = { search: string; skill: string };

export function fetchStudentAds(filters: StudentAdFilters) {
  return apiFetch<ListedStudentAd[]>("/student-ads" + buildQuery(filters));
}

export function publishStudentAd(input: StudentAdInput) {
  return apiFetch<StudentAd>("/student-ads/me", {
    method: "PUT",
    body: JSON.stringify(input),
  });
}

export function withdrawStudentAd() {
  return apiFetch<void>("/student-ads/me", { method: "DELETE" });
}

function invitationPath(adId: string, groupId: string) {
  return `/student-ads/${encodeURIComponent(adId)}/invitations/${encodeURIComponent(groupId)}`;
}

export function inviteStudent(adId: string, groupId: string) {
  return apiFetch<void>(invitationPath(adId, groupId), { method: "PUT" });
}

export function respondToInvitation(adId: string, groupId: string, decision: "accept" | "reject") {
  const path = invitationPath(adId, groupId);
  return decision === "accept"
    ? apiFetch<void>(path + "/accept", { method: "POST" })
    : apiFetch<void>(path, { method: "DELETE" });
}
