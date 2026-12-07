export type MoveAction = 'left' | 'right' | 'jump' | 'slide';
export type Action = MoveAction | 'pause';
export type ActionHandler = (action: Action) => void;

export const isMoveAction = (a: Action): a is MoveAction => a !== 'pause';
