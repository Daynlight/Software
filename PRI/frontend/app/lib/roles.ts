import { UsosUser } from "./session-client";

export function isPromotor(role: UsosUser["role"]): boolean {
  return role === "PROMOTOR";
}

/** Only students can create groups and ask to join them. */
export function canUseGroups(role: UsosUser["role"]): boolean {
  return role !== "OTHER" && role !== "PROMOTOR";
}