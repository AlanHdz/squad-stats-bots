import { randomInt } from "node:crypto";


export const DEFAULT_ICON_IDS = Array.from({ length: 29 }, (_, i) => i);

export function pickChallengeIcon(currentIconId: number | null | undefined): number {
  const choices = DEFAULT_ICON_IDS.filter((id) => id !== currentIconId);
  return choices[randomInt(choices.length)];
}