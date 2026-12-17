export type AuthStatus = "loading" | "signed_out" | "signed_in";
export type OwnerStatus = "unknown" | "checking" | "owner" | "not_owner" | "error";
export type AccessDecision = "loading" | "signed_out" | "allowed" | "not_owner" | "owner_check_failed";

export function resolveAccess(auth: AuthStatus, owner: OwnerStatus): AccessDecision {
  if (auth === "loading" || (auth === "signed_in" && (owner === "unknown" || owner === "checking"))) return "loading";
  if (auth === "signed_out") return "signed_out";
  if (owner === "owner") return "allowed";
  if (owner === "not_owner") return "not_owner";
  return "owner_check_failed";
}
