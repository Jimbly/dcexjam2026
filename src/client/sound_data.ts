import { UISoundID } from 'glov/client/ui';

export const SOUND_DATA = {
  // online multiplayer sounds, ignore these
  user_join: 'user_join',
  user_leave: 'user_leave',
  msg_in: 'msg_in',
  msg_err: 'msg_err',
  msg_out_err: 'msg_out_err',
  msg_out: 'msg_out',

  // UI sounds
  button_click: 'button_click',
  button_click2: { file: 'button_click', volume: 0.125 }, // touch movement controls - just hear footsteps
  // menus/general/etc
  rollover: { file: 'rollover', volume: 0.25 },

  // Game sounds
  hit: [{
    file: 'hit1',
    volume: 0.8,
  }, {
    file: 'hit2',
    volume: 0.8,
  }, {
    file: 'hit3',
    volume: 0.8,
  }, {
    file: 'hit4',
    volume: 0.8,
  }, {
    file: 'hit5',
    volume: 0.8,
  }],
  hit_double: 'hit_double',
  hit_half: 'hit_half',
  hurt: ['hurt1', 'hurt2', 'hurt3', 'hurt4', 'hurt5'],
  hurt_double: 'hurt_double',
  hurt_half: 'hurt_half',
  invalid: 'invalid',
  mkelem: 'hit_double',
  run: 'run', // really ran
  buff: 'buff',
  debuff: 'debuff',
  heal: 'heal',
  victory: {
    file: 'victory',
    volume: 0.5,
  },
  fail: 'fail',
  escape: 'escape',
  healpot: 'heal',
  skillpot: 'buff',
  stairs: 'stairs',
  footstep: [{
    file: 'footstep1',
    volume: 0.4,
  }, {
    file: 'footstep2',
    volume: 0.4,
  }, {
    file: 'footstep3',
    volume: 0.4,
  }, {
    file: 'footstep4',
    volume: 0.4,
  }, {
    file: 'footstep5',
    volume: 0.4,
  }],
  unlock: 'unlock',
  pickup: 'pickup',
  secret_door: 'secret_door',
  battle: {
    file: 'battle',
    volume: 0.67,
  },

  // TODO
  haste: 'buff',
  slow: 'debuff',
  egg_discard: 'debuff',
  egg_take: 'heal',
  egg_eat: 'buff',
  levelup: {
    file: 'victory',
    volume: 0.8,
  },
} satisfies Partial<Record<string, UISoundID | string | string[] | UISoundID[]>>;

export type GameSoundID = keyof typeof SOUND_DATA;

export function validSoundID(test: string): test is GameSoundID {
  return Boolean((SOUND_DATA as Partial<Record<string, unknown>>)[test]);
}
