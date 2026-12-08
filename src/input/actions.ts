/** Actions recorded by the simulation (and in replays). */
export type MoveAction = 'left' | 'right' | 'jump' | 'slide' | 'attack';
export type Action = MoveAction | 'pause';
export type ActionHandler = (action: Action) => void;

export const isMoveAction = (a: Action): a is MoveAction => a !== 'pause';
