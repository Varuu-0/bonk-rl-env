export interface PreviewFrameStep<T> {
  readonly tick: number;
  readonly frame: T;
}

/** Build one static preview frame; physics stepping is deliberately external. */
export function createPreviewFrameStepper<T>(renderFrame: (tick: number) => T): (tick: number) => PreviewFrameStep<T> {
  return (tick) => ({ tick, frame: renderFrame(tick) });
}
