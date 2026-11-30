// Render-side part definitions: one file per part kind (tech.md file-per-part rule).
import type { PartKind } from '../../sim/catalog.ts';
import { BALL_ICON } from './ball.ts';
import { PLANK_ICON } from './plank.ts';
import { BLOCK_ICON } from './block.ts';
import { DOMINO_ICON } from './domino.ts';
import { GOLF_BALL_ICON } from './golf-ball.ts';
import { PING_PONG_BALL_ICON } from './ping-pong-ball.ts';
import { BUMPER_ICON } from './bumper.ts';
import { FUNNEL_ICON } from './funnel.ts';
import { CHUTE_ICON } from './chute.ts';
import { BELL_ICON } from './bell.ts';
import { CUP_ICON } from './cup.ts';

export const PART_ICONS: Readonly<Record<PartKind, string>> = {
  ball: BALL_ICON,
  plank: PLANK_ICON,
  box: BLOCK_ICON,
  domino: DOMINO_ICON,
  'golf-ball': GOLF_BALL_ICON,
  'ping-pong-ball': PING_PONG_BALL_ICON,
  bumper: BUMPER_ICON,
  funnel: FUNNEL_ICON,
  chute: CHUTE_ICON,
  bell: BELL_ICON,
  cup: CUP_ICON,
};
