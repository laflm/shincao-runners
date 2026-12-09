/**
 * Multiplayer race (against bots now, online later: the race is deterministic and driven by inputs).
 * Rules asked for:
 *  - 3 lanes per player: 2 players = 6 lanes, 3 = 9, 4 = 12 (maximum).
 *  - Start on foot (main view); steal a car and keep it until the end of the race.
 *  - Every mistake slows a runner down, as in solo: it is the only way to overtake.
 *  - Side contact between two players = a hit for both; contact from behind = a hit for the one in front only.
 *  - ONE System for everybody (shared gauge), at the same speed for everybody: the running pace of the runner
 *    in front; when he drives, the System takes his car boost too, 10 s later. Each runner's place on the gauge is his distance to it. A hit slows a runner
 *    down (and a car slows down a little when it drives through an obstacle), so he falls back towards the System.
 *    No mistake = never caught, except for a very slow catch-up after 2 minutes.
 *  - Caught by the System = out (waiting). The last runner left is first.
 *  - When only one runner is left, every player out becomes a System player (black and red car): hitting the
 *    leader wins one place. If nobody catches him within lastStandTime seconds, the race ends.
 *  - If the System itself (not a System player) catches the leader, the leader gets a bonus.
 */
export const MULTIPLAYER = {
  minPlayers: 2,
  maxPlayers: 4,
  /** Players chosen by default on the race screen (the others are bots). */
  defaultPlayers: 4,
  /** Lanes added per player (LANES.band). */
  lanesPerPlayer: 3,
  /** Race rules applied to every runner (see RunRules in src/core/state.ts). */
  rules: { paceByTime: true, keepVehicle: true, sharedSystem: true },
  /** Camera on the wide road of a race: 1 = always centred on the player, sideways. */
  cameraFollow: 1,
  /** Seconds of "3, 2, 1" before the start. */
  countdown: 3,
  /** Contacts between players. */
  contacts: {
    /** Closer than this sideways (in lanes) and along the road (world units) = touching. */
    width: 0.6,
    depth: 0.9,
    /** Side contact: penalty for BOTH players (scaled by PURSUIT.penaltyScale like any hit). */
    sidePenalty: 20,
    /** Contact from behind: penalty for the player in FRONT only. */
    rearPenalty: 25,
  },
  /** The ONE System chasing every runner (rules.sharedSystem, src/multiplayer/shared-system.ts). */
  sharedSystem: {
    /** Distance (world units) between the System and a runner when his gauge is empty; gauge full = caught. */
    fullGap: 60,
    /**
     * The System runs at the running pace of the runner in front (no car boost). After catchUpAfter seconds of race,
     * it also gains catchUp units/s, plus catchUpGrowth more every second after that (very slow on purpose).
     */
    /**
     * When the runner in front drives, the System stays on foot for carDelay seconds, then takes his car boost too
     * (a clean car keeps its distance, driving through obstacles costs ground). false = the System never drives.
     */
    followCarBoost: true,
    carDelay: 10,
    catchUpAfter: 120,
    catchUp: 0.1,
    catchUpGrowth: 0.002,
    /**
     * Extra distance a hit costs, on top of the slow-down: (gauge points of the hit) × fullGap / PURSUIT.max × setbackScale.
     * 0 = a hit only slows the runner down (PURSUIT.stumbleSpeedFactor for PURSUIT.hitInvulnerable s); 1 = as hard as in solo.
     */
    setbackScale: 0,
    /** That distance is lost at most this fast (units/s), so the runner keeps moving forward. */
    setbackSpeed: 6,
    /** A hit by a player counts as his catch for this long (seconds) afterwards. */
    hitCredit: 3,
    /** Seconds given to the System players to catch the last runner; then the race ends (he wins). 0 = no limit. */
    lastStandTime: 15,
  },
  /** System players (players caught by the System, in black and red cars; they appear when one runner is left). */
  system: {
    /** Where a new System player appears: this far behind the leader. */
    startBehind: 30,
    /** Speed added while behind the leader, removed while ahead (units/s). */
    speedBonus: 5,
    aheadSlow: 3,
    /** Penalty for the leader when a System player hits him. */
    hitPenalty: 30,
    /** After a hit: the System player drops back this far and waits this long before hitting again. */
    knockBack: 14,
    hitCooldown: 2.5,
  },
  /** Coins for the leader if the System itself catches him (not a System player). */
  leaderCaughtBonus: 300,
  /** Coins per final place (1st, 2nd, ...), for the human player(s). */
  placeRewards: [400, 200, 100, 50],
  /** Colour of each player (ring under the runner, HUD). */
  colors: [0x37f2c8, 0xffd34d, 0xff2d55, 0x6b5bff],
  /** Bot players (src/multiplayer/bots.ts). */
  bots: {
    /** A System bot starts steering when the leader is closer than this (world units). */
    steerRange: 25,
    /** Runner bots use their chain attack and steal cars. */
    attacks: true,
    steal: true,
    /** A runner bot leaves its lane when a System car is behind it in that lane, this close (world units). */
    dodgeSystem: 6,
    /** Runner bots are not perfect: chance per second to freeze (no input) for freezeTime seconds. Higher = easier race. */
    freezePerSecond: 0.06,
    freezeTime: 0.7,
  },
  /** Names of the bots (players 2 to 4). */
  botNames: ['Kenzo', 'Mira', 'Duke'],
};
