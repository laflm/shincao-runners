/** Turns variable frame times into a whole number of fixed simulation steps. */
export class FixedLoop {
  private accumulator = 0;

  constructor(
    private readonly step: number,
    private readonly maxFrameTime: number,
  ) {}

  advance(frameSeconds: number, tick: () => void): number {
    this.accumulator += Math.min(Math.max(frameSeconds, 0), this.maxFrameTime);
    let count = 0;
    // The tiny margin absorbs floating point error at exact multiples.
    while (this.accumulator >= this.step - 1e-9) {
      tick();
      this.accumulator -= this.step;
      count += 1;
    }
    return count;
  }

  reset(): void {
    this.accumulator = 0;
  }
}
