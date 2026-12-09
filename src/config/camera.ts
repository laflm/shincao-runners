/**
 * Camera. Two views:
 * - `main`: the normal view. Low camera behind the runner: the character fills about a third
 *   of the screen height and the tops of the nearest buildings are out of the picture.
 * - `wide`: the secondary view (the step 1 to 5 view). High camera, long road, whole buildings.
 *   Used while driving a stolen car (see src/config/vehicles.ts).
 * The game blends from one to the other in `transitionTime` seconds.
 */
export interface CameraView {
  /** Horizon line, as a fraction of the view height. */
  horizon: number;
  /** Line where the player stands, as a fraction of the view height. */
  playerLine: number;
  /** Height of the character drawing (CHARACTER_SHEET.worldSize[1]) as a fraction of the view height. */
  playerScreenShare: number;
  /** Perspective strength: smaller = stronger depth effect (things shrink faster ahead). */
  focal: number;
  /** How much the camera follows the player sideways (0 = never, 1 = always centred). */
  followX: number;
  /** Farthest and nearest depth drawn (negative = behind the player). Must stay above -focal. */
  farDepth: number;
  nearDepth: number;
}

export const CAMERA_VIEWS = {
  main: { horizon: 0.42, playerLine: 0.93, playerScreenShare: 0.34, focal: 5.5, followX: 0.8, farDepth: 90, nearDepth: -1.5 },
  wide: { horizon: 0.34, playerLine: 0.8, playerScreenShare: 0.137, focal: 9, followX: 0.35, farDepth: 90, nearDepth: -3.2 },
} satisfies Record<string, CameraView>;

export type CameraViewName = keyof typeof CAMERA_VIEWS;

export const CAMERA = {
  /** Virtual width in pixels. All drawing uses virtual pixels. */
  viewWidth: 720,
  /** Virtual height limits (portrait ratios from 9:16 to about 9:20). */
  minViewHeight: 1280,
  maxViewHeight: 1600,
  /** View during a normal run, and while driving. */
  runView: 'main' as CameraViewName,
  driveView: 'wide' as CameraViewName,
  /** Seconds to blend from one view to the other. */
  transitionTime: 0.6,
};

/** Farthest depth any view can show (the course is generated up to there). A function: a content pack may change the views. */
export const maxFarDepth = (): number => Math.max(...Object.values(CAMERA_VIEWS).map((v) => v.farDepth));
