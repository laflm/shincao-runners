/**
 * Multiplayer race (against bots now, online later: the race is deterministic and driven by inputs).
 * Rules asked for:
 *  - 3 lanes per player: 2 players = 6 lanes, 3 = 9, 4 = 12 (maximum).
 *  - Start on foot (main view); steal a car and keep it until the end of the race.
 *  - Every mistake slows a runner down, as in solo: it is the only way to overtake.
 *  - Side contact between two players = a hit for both; contact from behind = a hit for the one in front only.
 *  - Caught by the System = out. The last runner left is first.
 *  - Players out become System players (black and red cars): hitting the leader wins them one place.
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
  rules: { paceByTime: true, keepVehicle: true },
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
  /** System players (players caught by the System, in black and red cars). */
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
