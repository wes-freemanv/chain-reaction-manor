// Part kinds the player can place, and the spec each one produces (file-per-part:
// src/sim/parts/<kind>.ts, plus a render definition in src/render/parts/<kind>.ts).
import type { PartSpec } from './parts.ts';
import type { MaterialId } from './materials.ts';
import { BALL } from './parts/ball.ts';
import { PLANK } from './parts/plank.ts';
import { BLOCK } from './parts/block.ts';
import { DOMINO } from './parts/domino.ts';
import { GOLF_BALL } from './parts/golf-ball.ts';
import { PING_PONG_BALL } from './parts/ping-pong-ball.ts';
import { BUMPER } from './parts/bumper.ts';
import { FUNNEL_PART } from './parts/funnel.ts';
import { CHUTE } from './parts/chute.ts';
import { BELL } from './parts/bell.ts';
import { CUP_PART } from './parts/cup.ts';

export type PartKind =
  | 'ball'
  | 'plank'
  | 'box'
  | 'domino'
  | 'golf-ball'
  | 'ping-pong-ball'
  | 'bumper'
  | 'funnel'
  | 'chute'
  | 'bell'
  | 'cup';

export interface PartKindDef {
  label: string;
  /** Materials this kind can be made of; the first is the default. One entry = fixed. */
  materials: readonly MaterialId[];
  /** Only the level editor offers it (goals). */
  editorOnly?: boolean;
  make(id: number, x: number, y: number, rot: number, mat: MaterialId): PartSpec;
}

export const PART_KINDS: Readonly<Record<PartKind, PartKindDef>> = {
  ball: BALL,
  plank: PLANK,
  box: BLOCK,
  domino: DOMINO,
  'golf-ball': GOLF_BALL,
  'ping-pong-ball': PING_PONG_BALL,
  bumper: BUMPER,
  funnel: FUNNEL_PART,
  chute: CHUTE,
  bell: BELL,
  cup: CUP_PART,
};
