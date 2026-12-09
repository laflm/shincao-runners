import { CHAIN_IDS } from '../config/chains';
import { MULTIPLAYER } from '../config/multiplayer';
import { randomSeed } from '../core/seed';
import type { Action } from '../input/actions';
import type { SharedProfile } from '../profile/shared-profile';
import type { createRaceUi } from '../ui/race-ui';
import { useSoloLanes } from './lanes';
import type { RaceEntrant } from './race';
import { RaceSession } from './race-session';
import { raceReward } from './ranking';

type RaceUi = ReturnType<typeof createRaceUi>;

/**
 * Multiplayer mode seen from the app: builds the players (you + bots), runs the race session,
 * gives the coins at the end, and goes back to the solo road when you leave.
 */
export class RaceMode {
  session: RaceSession | null = null;
  private players = MULTIPLAYER.defaultPlayers;
  private rewarded = false;

  constructor(private readonly profile: SharedProfile, private readonly ui: RaceUi,
    private readonly onExit: () => void, private readonly fixedSeed: number | null = null) {}

  get active(): boolean {
    return this.session !== null;
  }

  /** You (equipped chain and levels of your profile) + bots with different chains. */
  entrants(players: number): RaceEntrant[] {
    const data = this.profile.data;
    const me: RaceEntrant = { name: 'me', human: true, chain: data.equipped, chainLevel: data.levels[data.equipped], vehicleLevels: { ...data.vehicleLevels } };
    const bots = Array.from({ length: players - 1 }, (_, i): RaceEntrant => ({
      name: MULTIPLAYER.botNames[i % MULTIPLAYER.botNames.length]!, human: false,
      chain: CHAIN_IDS[(i + 1) % CHAIN_IDS.length], chainLevel: 1 + (i % 3),
    }));
    return [me, ...bots];
  }

  start(players: number = this.players): void {
    this.players = players;
    this.rewarded = false;
    this.session = new RaceSession(this.fixedSeed ?? randomSeed(), this.entrants(players), 0);
    this.ui.showOverlay(true);
  }

  handle(action: Action): void {
    this.session?.handle(action);
  }

  pause(): void {
    this.session?.pause();
  }

  update(elapsed: number): void {
    const s = this.session;
    if (!s) return;
    s.update(elapsed);
    this.ui.update(s.race, s.me, s.phase, s.countdown);
    if (s.phase === 'over' && !this.rewarded) {
      this.rewarded = true;
      const me = s.player;
      const reward = raceReward(s.race, me.id);
      const coins = { picked: me.state.stats.coins, place: reward.placeCoins, bonus: reward.bonus };
      this.profile.addCoins(coins.picked + coins.place + coins.bonus);
      this.ui.showResults(s.race, me.id, coins);
    }
  }

  /** Back to solo: 3 lanes again, solo menu. */
  exit(): void {
    this.session = null;
    this.ui.hideAll();
    useSoloLanes();
    this.onExit();
  }
}
