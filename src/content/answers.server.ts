import "server-only";

import type { StartupId } from "./startups";

// Index (0–2) of the true description in each startup's quizOptions.
// `import "server-only"` makes the build fail if a client component imports this,
// so answers never reach the browser before the reveal.
// `Record<StartupId, number>` makes tsc fail if a startup is added or removed
// in startups.ts without updating this map.
export const ANSWERS: Record<StartupId, number> = {
  aurora: 1,
  kumo: 0,
  midori: 2,
  sensei: 0,
  tsugi: 1,
};
