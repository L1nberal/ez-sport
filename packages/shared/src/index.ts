export { PROTOCOL_VERSION } from './protocol/version.ts';
export { CAMPUS, type SportId, type StallId, type Zone } from './campus/layout.ts';
export { BACKDROP } from './campus/backdrop.ts';
export { MOOD_IDS, nextMood, type MoodId } from './campus/mood.ts';
export { FixedLoop, TICK } from './sim/fixedLoop.ts';
export { AutoRun, type AutoRunOutput, type AutoRunStatus } from './sim/movement/autoRun.ts';
export { clearance, resolveCollisions, type Bounds, type Collider, type World } from './sim/movement/collision.ts';
export { createPlayer, stepPlayer, type MoveInput, type PlayerState } from './sim/movement/movement.ts';
export { NavGrid, type Point } from './sim/movement/pathfinding.ts';
export {
  DEFAULT_LOOK,
  EXPRESSIONS,
  HAIR_COLORS,
  HAIR_STYLES,
  parseLook,
  randomLook,
  SHIRT_COLORS,
  type Expression,
  type HairColor,
  type HairStyle,
  type Look,
  type ShirtColor,
} from './profile/look.ts';
export { decodeSave, encodeSave, type Decoded } from './profile/code.ts';
export { COINS_MAX, isNewerSave, newSave, parseSave, SAVE_VERSION, type Save } from './profile/save.ts';
export { cleanNickname, NICKNAME_MAX, NICKNAME_MIN, nicknameLength, randomNickname } from './profile/nickname.ts';
