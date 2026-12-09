import { MULTIPLAYER } from '../config/multiplayer';
import { SIMULATION } from '../config/simulation';
import { FixedLoop } from '../core/fixed-loop';
import { isMoveAction, type Action, type MoveAction } from '../input/actions';
import { botActions } from './bots';
import { createRace, stepRace, type RaceEntrant, type RacePlayer, type RaceState } from './race';

export type RacePhase = 'countdown' | 'running' | 'paused' | 'over';

/**
 * Where a player's inputs come from. Local = this device, bot = the AI.
 * Online play will add a remote source (inputs received from the network) without changing the race.
 */
export interface InputSource {
  take(race: RaceState, player: RacePlayer): MoveAction[];
}

export class LocalInput implements InputSource {
  private readonly queue: MoveAction[] = [];
  push(action: MoveAction): void { this.queue.push(action); }
  clear(): void { this.queue.length = 0; }
  take(_race: RaceState, player: RacePlayer): MoveAction[] {
    // System players and players out only steer.
    const actions = player.role !== 'runner' ? this.queue.filter((a) => a === 'left' || a === 'right') : this.queue.slice();
    this.queue.length = 0;
    return actions;
  }
}

export const botInput: InputSource = { take: (race, player) => botActions(race, player) };

/** Everything needed to play a race again: seed, players, and the inputs of the human players. */
export interface RaceReplay {
  seed: number;
  entrants: RaceEntrant[];
  ticks: number;
  inputs: Array<[tick: number, player: number, action: MoveAction]>;
}

/** One race: countdown, fixed-step updates, pause, inputs of every player, record for replays. */
export class RaceSession {
  phase: RacePhase = 'countdown';
  countdown: number = MULTIPLAYER.countdown;
  readonly race: RaceState;
  private readonly loop = new FixedLoop(SIMULATION.step, SIMULATION.maxFrameTime);
  private readonly sources: InputSource[];
  private readonly local = new LocalInput();
  private readonly record: RaceReplay['inputs'] = [];

  /** `me` = index of the player controlled on this device. */
  constructor(readonly seed: number, readonly entrants: RaceEntrant[], readonly me = 0) {
    this.race = createRace(seed, entrants);
    this.sources = this.race.players.map((p) => (p.id === me ? this.local : p.human ? new LocalInput() : botInput));
  }

  get player(): RacePlayer {
    return this.race.players[this.me]!;
  }

  handle(action: Action): void {
    if (action === 'pause') {
      if (this.phase === 'running') this.phase = 'paused';
      else if (this.phase === 'paused') { this.phase = 'running'; this.loop.reset(); }
      return;
    }
    if (this.phase === 'running' && isMoveAction(action)) this.local.push(action);
  }

  pause(): void {
    if (this.phase === 'running') this.phase = 'paused';
  }

  update(elapsed: number): void {
    if (this.phase === 'countdown') {
      this.countdown -= Math.min(elapsed, SIMULATION.maxFrameTime);
      if (this.countdown <= 0) { this.phase = 'running'; this.loop.reset(); }
      return;
    }
    if (this.phase !== 'running') return;
    this.loop.advance(elapsed, () => this.tick());
  }

  /** One fixed step: every player's inputs, then the race. */
  tick(): void {
    if (this.race.over) return;
    const inputs = this.race.players.map((p) => this.sources[p.id]!.take(this.race, p));
    for (const p of this.race.players) {
      if (p.human) for (const a of inputs[p.id]!) this.record.push([this.race.tick, p.id, a]);
    }
    stepRace(this.race, inputs);
    if (this.race.over) this.phase = 'over';
  }

  replay(): RaceReplay {
    return { seed: this.seed, entrants: this.entrants.map((e) => ({ ...e })), ticks: this.race.tick, inputs: this.record.slice() };
  }
}

/** Plays a recorded race again (bots decide again, the same way) and returns the final race. */
export function runRaceReplay(replay: RaceReplay): RaceState {
  const race = createRace(replay.seed, replay.entrants);
  let next = 0;
  while (race.tick < replay.ticks && !race.over) {
    const inputs = race.players.map((p): MoveAction[] => {
      if (!p.human) return botActions(race, p);
      const mine: MoveAction[] = [];
      for (let i = next; i < replay.inputs.length && replay.inputs[i]![0] === race.tick; i += 1) {
        if (replay.inputs[i]![1] === p.id) mine.push(replay.inputs[i]![2]);
      }
      return mine;
    });
    while (next < replay.inputs.length && replay.inputs[next]![0] === race.tick) next += 1;
    stepRace(race, inputs);
  }
  return race;
}
