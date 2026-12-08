import { RUN } from '../config/run';
import { SIMULATION } from '../config/simulation';
import { isMoveAction, type Action, type MoveAction } from '../input/actions';
import { FixedLoop } from './fixed-loop';
import { ReplayRecorder } from './replay';
import { stepSimulation } from './simulation';
import { createState, type GameState, type StateOptions } from './state';

export type Phase = 'ready' | 'running' | 'paused' | 'over';

/** One run and its restarts: phases, queued inputs and fixed-step updates. */
export class Session {
  phase: Phase = 'ready';
  state: GameState;
  recorder: ReplayRecorder;
  private readonly loop = new FixedLoop(SIMULATION.step, SIMULATION.maxFrameTime);
  private queue: MoveAction[] = [];
  private overTime = 0;

  /** `nextSeed` gives the seed of each new run after a capture; without it the course is replayed. */
  constructor(private seed: number, private options: StateOptions = {}, private readonly nextSeed?: () => number) {
    this.state = createState(seed, options);
    this.recorder = new ReplayRecorder(options);
  }

  handle(action: Action): void {
    if (this.phase === 'ready') this.start();
    else if (this.phase === 'over') {
      if (action !== 'pause') this.restart();
    } else if (action === 'pause') {
      if (this.phase === 'running') this.pause();
      else this.resume();
    } else if (this.phase === 'running' && isMoveAction(action)) {
      this.queue.push(action);
    }
  }

  /** Tap on the screen: start, or restart after a crash. */
  primary(): void {
    if (this.phase === 'ready') this.start();
    else if (this.phase === 'over') this.restart();
  }

  get canRestart(): boolean {
    return this.phase === 'over' && this.overTime >= RUN.restartDelay;
  }

  /** Equips another chain/level. Applied now on the start screen, otherwise at the next run. */
  setLoadout(chain: StateOptions['chain'], chainLevel: number): void {
    this.options = { ...this.options, chain, chainLevel };
    if (this.phase === 'ready') {
      this.state = createState(this.seed, this.options);
      this.recorder = new ReplayRecorder(this.options);
    }
  }

  start(): void {
    if (this.phase === 'ready') this.phase = 'running';
  }

  restart(): void {
    if (!this.canRestart) return;
    if (this.nextSeed) this.seed = this.nextSeed();
    this.state = createState(this.seed, this.options);
    this.recorder = new ReplayRecorder(this.options);
    this.queue.length = 0;
    this.loop.reset();
    this.phase = 'running';
  }

  pause(): void {
    if (this.phase !== 'running') return;
    this.phase = 'paused';
    this.queue.length = 0;
  }

  resume(): void {
    if (this.phase !== 'paused') return;
    this.phase = 'running';
    this.loop.reset();
  }

  update(frameSeconds: number): void {
    if (this.phase === 'over') this.overTime += Math.max(0, frameSeconds);
    if (this.phase !== 'running') return;
    this.loop.advance(frameSeconds, this.tick);
  }

  private readonly tick = (): void => {
    if (this.state.over) return;
    this.recorder.record(this.state.tick, this.queue);
    stepSimulation(this.state, this.queue);
    this.queue.length = 0;
    if (this.state.over) {
      this.phase = 'over';
      this.overTime = 0;
    }
  };
}
