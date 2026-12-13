/**
 * `m:ss`, growing to `h:mm:ss` past an hour. `round: "up"` suits remaining-time badges so the last
 * second still reads `0:01`; non-finite or negative input clamps to `0:00`.
 */
export function formatMediaTime(seconds: number, round: "up" | "down" = "down"): string {
  const total =
    !Number.isFinite(seconds) || seconds < 0
      ? 0
      : round === "up"
        ? Math.ceil(seconds)
        : Math.floor(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = String(total % 60).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`;
}
