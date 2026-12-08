import type { AttackKind } from '../../config/chains';
import { dashPower } from './dash';
import { projectilePower } from './projectile';
import type { AttackPower } from './types';

/** Attack registry: add a new kind here (and in AttackKind) to make it usable by CHAINS. */
export const POWERS: Record<AttackKind, AttackPower> = {
  projectile: projectilePower,
  dash: dashPower,
};
