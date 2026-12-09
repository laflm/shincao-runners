import type { MoveAction } from '../input/actions';
import { applyRevive } from '../run-flow/revive';
import { stepSimulation } from './simulation';
import { createState, type GameState, type StateOptions } from './state';

export interface ReplayData {
  seed: number;
  options: StateOptions;
  ticks: number;
  inputs: Array<[tick: number, action: MoveAction]>;
  /** Ticks where the caught player was revived (src/run-flow/revive.ts). */
  revives: number[];
}

export class ReplayRecorder {
  private readonly inputs: ReplayData['inputs'] = [];
  private readonly revives: number[] = [];

  constructor(private readonly options: StateOptions = {}) {}

  record(tick: number, actions: readonly MoveAction[]): void {
    for (const action of actions) this.inputs.push([tick, action]);
  }

  recordRevive(tick: number): void {
    this.revives.push(tick);
  }

  export(state: GameState): ReplayData {
    return { seed: state.seed, options: { ...this.options }, ticks: state.tick, inputs: this.inputs.slice(), revives: this.revives.slice() };
  }
}

/** Plays a recorded run again and returns the final state. */
export function runReplay(replay: ReplayData): GameState {
  const state = createState(replay.seed, replay.options);
  let next = 0;
  while (state.tick < replay.ticks) {
    if (state.over) {
      if ((replay.revives ?? []).includes(state.tick) && applyRevive(state)) continue;
      break;
    }
    const actions: MoveAction[] = [];
    while (replay.inputs[next]?.[0] === state.tick) actions.push(replay.inputs[next++]![1]);
    stepSimulation(state, actions);
  }
  return state;
}
