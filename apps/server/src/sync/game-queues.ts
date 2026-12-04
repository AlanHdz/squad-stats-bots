export const ALLOWED_QUEUE_IDS: ReadonlySet<number> = new Set([
  400,  // Normal Draft
  420,  // Ranked Solo/Duo
  430,  // Normal Blind
  440,  // Ranked Flex
  450,  // ARAM
  480,  // Swiftplay
  490,  // Quickplay
  700,  // Clash
  2400, // ARAM: Caos (Mayhem)
]);