const known = ["VERIFY", "SCHEMA_SLOTS", "REPLY_LOOP"] as const;
export type FeatureFlag = (typeof known)[number];
export type FlagSelection = "all" | "none";

export function flagEnabled(flag: FeatureFlag, selection?: FlagSelection): boolean {
  if (selection === "all") return true;
  if (selection === "none") return false;
  const configured = (process.env.NEXT_PUBLIC_FLAGS ?? known.join(","))
    .split(",").map((entry) => entry.trim().toUpperCase());
  return configured.includes(flag);
}
