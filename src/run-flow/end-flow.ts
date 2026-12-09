import { END_SEQUENCE, REVIVE, type EndScreen } from '../config/run-flow';
import type { Session } from '../core/session';
import { computeRewards, type RunRewards } from '../economy/rewards';
import type { SharedProfile } from '../profile/shared-profile';
import { revivesLeft } from './revive';

/** Ways the player can revive right now. */
export interface ReviveOptions {
  /** Special items in stock (0 = option not offered). */
  items: number;
  /** Whole balance that would be spent (0 = option not offered). */
  coins: number;
}

/** What the end screens must be able to show (src/ui/end-screens.ts). */
export interface EndScreensView {
  showContinue(options: ReviveOptions, choose: (choice: 'item' | 'coins' | 'decline') => void): void;
  showRewards(rewards: RunRewards, next: () => void): void;
  showShopPrompt(answer: (yes: boolean) => void): void;
  hide(): void;
}

export interface EndFlowDeps {
  session: Session;
  profile: SharedProfile;
  view: EndScreensView;
  /** Opens the shop; `onClose` is called when the player leaves it. */
  openShop(onClose: () => void): void;
  /** Called when the flow goes back to the menu. */
  onMenu(): void;
  sequence?: readonly EndScreen[];
}

/**
 * Sequence of screens after a capture (src/config/run-flow.ts):
 * continue? → rewards → go to the shop? → pre-run menu.
 * Coins picked up are credited as soon as the player is caught (they count for a revive);
 * the end-of-run rewards are given once, when the run is really over.
 */
export class EndFlow {
  private index = -1;
  private credited = 0;
  private rewards: RunRewards | null = null;
  private active = false;
  private readonly sequence: readonly EndScreen[];

  constructor(private readonly deps: EndFlowDeps) {
    this.sequence = deps.sequence ?? END_SEQUENCE;
  }

  get isActive(): boolean { return this.active; }
  get screen(): EndScreen | null { return this.active ? this.sequence[this.index] ?? null : null; }
  get lastRewards(): RunRewards | null { return this.rewards; }

  /** A new run started: nothing credited yet. */
  newRun(): void {
    this.index = -1;
    this.credited = 0;
    this.rewards = null;
    this.active = false;
    this.deps.view.hide();
  }

  /** Puts the coins picked up since the last time into the profile. */
  private creditCoins(): void {
    const picked = this.deps.session.state.stats.coins;
    if (picked > this.credited) this.deps.profile.addCoins(picked - this.credited);
    this.credited = picked;
  }

  reviveOptions(): ReviveOptions | null {
    if (revivesLeft(this.deps.session.state) <= 0) return null;
    const items = REVIVE.withItem ? this.deps.profile.itemCount('revive') : 0;
    const coins = REVIVE.withAllCoins && this.deps.profile.coins >= REVIVE.minCoins ? this.deps.profile.coins : 0;
    return items > 0 || coins > 0 ? { items, coins } : null;
  }

  /** The System caught the player. */
  onCaught(): void {
    this.creditCoins();
    if (this.sequence.length === 0) {
      this.grant(); // no screens: the run is over now (a tap restarts)
      return;
    }
    this.active = true;
    this.index = -1;
    this.next();
  }

  private grant(): RunRewards {
    if (!this.rewards) {
      this.creditCoins();
      this.rewards = computeRewards(this.deps.session.state, this.deps.profile.data);
      this.deps.profile.finishRun(this.rewards);
    }
    return this.rewards;
  }

  private next(): void {
    this.index += 1;
    const screen = this.sequence[this.index];
    const view = this.deps.view;
    if (screen === undefined) {
      this.finish();
      return;
    }
    if (screen === 'continue') {
      const options = this.reviveOptions();
      if (!options) {
        this.next();
        return;
      }
      view.showContinue(options, (choice) => this.choose(choice));
    } else if (screen === 'rewards') {
      view.showRewards(this.grant(), () => this.next());
    } else if (screen === 'shopPrompt') {
      this.grant();
      view.showShopPrompt((yes) => {
        if (!yes) {
          this.next();
          return;
        }
        view.hide();
        this.deps.openShop(() => this.next());
      });
    }
  }

  private choose(choice: 'item' | 'coins' | 'decline'): void {
    const { profile, session, view } = this.deps;
    const options = this.reviveOptions();
    if (choice === 'decline' || !options) {
      this.next();
      return;
    }
    const paid = choice === 'item' ? options.items > 0 && profile.useItem('revive') : options.coins > 0 && profile.spendAllCoins() > 0;
    if (!paid || !session.revive()) {
      this.next();
      return;
    }
    this.active = false;
    view.hide();
  }

  private finish(): void {
    this.grant();
    this.active = false;
    this.deps.view.hide();
    this.deps.session.toMenu();
    this.newRun();
    this.deps.onMenu();
  }
}
