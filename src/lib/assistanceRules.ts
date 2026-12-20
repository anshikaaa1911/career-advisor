export type HelpStatus = "open" | "assigned" | "in_progress" | "completed" | "cancelled";
export type HelpAction = "accept" | "start" | "complete" | "cancel";

export function nextHelpStatus(current: HelpStatus, action: HelpAction, isSenior: boolean, isAssignedHelper: boolean): HelpStatus | null {
  if (action === "accept") return current === "open" && !isSenior ? "assigned" : null;
  if (action === "start") return current === "assigned" && isAssignedHelper ? "in_progress" : null;
  if (action === "complete") return current === "in_progress" && (isSenior || isAssignedHelper) ? "completed" : null;
  return isSenior && ["open", "assigned", "in_progress"].includes(current) ? "cancelled" : null;
}
