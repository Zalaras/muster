/** The prefs object a fresh scratch daemon serves in GET /api/state before any PUT /api/prefs —
 * the exact wire value, so a spec asserting it with `toEqual` fails on any added or changed key. */
export const FRESH_DAEMON_PREFS = {
  view: "focus",
  density: "2x2",
  usageModel: "Fable",
  railSort: "manual",
  theme: "follow",
  updateCheck: true,
  railDensity: "comfortable",
  railActivity: "turn",
  hideEnded: false,
  notifications: {
    enabled: true,
    channel: "auto",
    sound: true,
    fiveHourAt: 80,
    sevenDayAt: 90,
    events: {
      permission: true,
      turnFinished: false,
      turnFailed: true,
      sessionEnded: true,
      fiveHour: true,
      sevenDay: true,
      limitReset: false,
      claudeUpdated: true,
    },
  },
} as const;
