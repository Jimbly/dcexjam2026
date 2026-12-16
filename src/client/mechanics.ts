export const ELEMENT = {
  FIRE: 0,
  ICE: 1,
  LIGHT: 2,
  DARK: 3,
};
export const ELEMENT_NAMES = [
  '[c=fire]FIRE[/c]',
  '[c=ice]ICE[/c]',
  '[c=light]LIGHT[/c]',
  '[c=dark]DARK[/c]',
];

export const ELEMENT_NAMES_SHORT = [
  '[c=fire]Fr[/c]',
  '[c=ice]Ic[/c]',
  '[c=light]Lt[/c]',
  '[c=dark]Dk[/c]',
];

export const MAX_LEVEL = 5;

export const MAX_POTS = 10;
export const POTION_SIZE: TSMap<number> = {
  healpot: 20,
  skillpot: 10,
};

import assert from 'assert';
import { Optional, TSMap } from 'glov/common/types';
import { lerp } from 'glov/common/util';
import { unreachable } from 'glov/common/verify';
import { myEnt } from './client_entities';
import { BaseBattleStats, CombatMechanicsState, EntCombatStats } from './combat';
import { CharData } from './entity_game_client';

const { abs, floor, max, min, pow, random } = Math;

export type SkillEffect = 'damage' | 'haste';

export type Team = 'enemies' | 'chars';

export type Skill = {
  id: SkillID;
  name: string;
  time: number;
  sp: number;
  targets: Team | 'self';
  targets_all?: boolean;
  value?: number;
  elem?: number | null;
  effect: SkillEffect;
  desc: string;
};

const SKILLSpre = {
  basic: {
    name: 'Basic Attack',
    time: 6,
    sp: 0,
    targets: 'enemies',
    effect: 'damage',
    value: 1,
    desc: '',
  },
  quickhit: {
    name: 'Quick Hit',
    time: 4,
    sp: 1,
    targets: 'enemies',
    effect: 'damage',
    value: 1,
    desc: 'A quick hit dealing full damage in reduced time to a single enemy.',
  },
  hasteall: {
    name: 'Haste All',
    time: 6,
    sp: 1,
    targets: 'chars',
    targets_all: true,
    effect: 'haste',
    value: 2,
    desc: 'Speed up all allies\' next action by 2[img=clock-cyan].',
  },
  hasteone: {
    name: 'Haste',
    time: 6,
    sp: 1,
    targets: 'chars',
    effect: 'haste',
    value: 6,
    desc: 'Speed up one ally\'s next action by 6[img=clock-cyan].',
  },
} satisfies TSMap<Optional<Skill, 'id'>>;
export type SkillID = keyof typeof SKILLSpre;
const SKILLS = SKILLSpre as Record<SkillID, Skill>;
{
  let id: SkillID;
  for (id in SKILLS) {
    SKILLS[id].id = id;
  }
}

export function skillGetBasic(char: EntCombatStats): Skill {
  return SKILLS.basic;
}

export function skillsGet(char: EntCombatStats): Skill[] {
  return [SKILLS.quickhit, SKILLS.hasteall, SKILLS.hasteone];
}

// return 0...1 weighted around 0.5
function bellish(xin: number, exp: number): number {
  // also reasonable: return easeInOut(xin, 1/exp);
  xin = xin * 2 - 1; // -> -1..1
  let y = 1 - abs(pow(xin, exp)); // 0..1 weighted to 1
  if (xin < 0) {
    return y * 0.5;
  } else {
    return 1 - y * 0.5;
  }
}

function roundRand(v: number): number {
  return floor(v + random());
}

export function damageRaw(attacker_atk: number, defender_def: number, scalar: number): number {
  let dam = attacker_atk * attacker_atk / (attacker_atk + defender_def) * scalar;
  dam *= lerp(bellish(random(), 3), 0.8, 1.2);
  dam = roundRand(dam);
  dam = max(1, dam);
  return dam;
}

export function elemBonus(attacker_elem: number, defender_elem: number): number {
  if (attacker_elem === defender_elem) {
    return 0.5;
  }
  if ((attacker_elem ^ 1) === defender_elem) {
    return 2;
  }
  return 1;
}

export type SkillResult = {
  type: 'damage' | 'message' | 'buff';
  team: Team;
  who: number;
  msg_start?: string;
  msg_end?: string;
  value: number;
};

function isValidTarget(state: CombatMechanicsState, skill: Skill, thing: EntCombatStats): boolean {
  if (!thing.hp) {
    return false;
  }

  if (skill.effect === 'haste') {
    if (thing.t <= state.t) {
      return false;
    }
  }

  return true;
}

export type SkillTarget = ['enemies'|'chars', number, EntCombatStats];
export function skillGetTargets(
  state: CombatMechanicsState,
  char: EntCombatStats,
  char_idx: number,
  skill: Skill,
  target_idx: number
): SkillTarget[] {
  let targets: SkillTarget[] = [];

  if (skill.targets === 'self') {
    if (isValidTarget(state, skill, char)) {
      targets.push(['chars', char_idx, char]);
    }
  } else {
    assert(skill.targets === 'enemies' || skill.targets === 'chars');
    let list = state[skill.targets];
    if (skill.targets_all) {
      for (let ii = 0; ii < list.length; ++ii) {
        let ent = list[ii];
        if (ent && isValidTarget(state, skill, ent)) {
          targets.push([skill.targets, ii, ent]);
        }
      }
    } else {
      let ent = list[target_idx];
      if (ent && isValidTarget(state, skill, ent)) {
        targets.push([skill.targets, target_idx, ent]);
      }
    }
  }
  return targets;
}

export function skillApply(
  state: CombatMechanicsState,
  char: EntCombatStats,
  char_idx: number,
  skill: Skill,
  target_idx: number
): SkillResult[] {
  let targets = skillGetTargets(state, char, char_idx, skill, target_idx);
  assert(targets.length);
  let results: SkillResult[] = [];

  char.sp -= skill.sp;

  for (let ii = 0; ii < targets.length; ++ii) {
    let target_info = targets[ii];
    let target = target_info[2];
    if (skill.effect === 'damage') {
      let bonus = 1;
      if (skill.elem === null) {
        // no bonus
      } else if (typeof skill.elem === 'number') {
        bonus = elemBonus(skill.elem, target.elem);
      } else {
        // use character
        bonus = elemBonus(char.elem, target.elem);
      }
      let damage = damageRaw(char.atk, target.def, (skill.value || 1) * bonus);
      target.hp = max(0, target.hp - damage);
      let msg_end: undefined | string;
      if (!target.hp) {
        msg_end = `${target.name} (${target_info[1] + 1}) DIES!`;
      }
      results.push({
        type: 'damage',
        team: target_info[0],
        who: target_info[1],
        msg_start: `${char.name} (${char_idx + 1}) hits` +
          ` ${target.name} (${target_info[1] + 1}) for [c=damage]${damage}[/c]` +
          (bonus !== 1 ? ` (x${bonus})` : ''),
        msg_end,
        value: damage,
      });
    } else if (skill.effect === 'haste') {
      assert(skill.value);
      target.t = max(state.t, target.t - skill.value);
    } else {
      unreachable(skill.effect);
    }
  }

  return results;
}

export function battleStatsFromCharacter(char: CharData): BaseBattleStats {
  let elem = 0;
  for (let ii = 0; ii < 4; ++ii) {
    if (char.elems[ii] > char.elems[elem]) {
      elem = ii;
    }
  }
  return {
    name: char.name,
    level: char.level,
    hp: 20 + char.level * 20 + char.elems[ELEMENT.LIGHT],
    sp: 6 + char.level * 4 + char.elems[ELEMENT.FIRE],
    atk: 6 + char.level * 4 + char.elems[ELEMENT.DARK],
    def: 6 + char.level * 4 + char.elems[ELEMENT.ICE],
    spd: 0,
    elem,
  };
}

export function applyCharStats(char: CharData): void {
  let cs = battleStatsFromCharacter(char);
  if (cs.hp !== char.hp_max) {
    if (cs.hp > char.hp_max) {
      char.hp += cs.hp - char.hp_max;
    } else {
      char.hp = min(char.hp, cs.hp);
    }
    char.hp_max = cs.hp;
  }
  if (cs.sp !== char.sp_max) {
    if (cs.sp > char.sp_max) {
      char.sp += cs.sp - char.sp_max;
    } else {
      char.sp = min(char.sp, cs.sp);
    }
    char.sp_max = cs.sp;
  }
}

const XP_TABLE = [
  0,
  15, // to get to level 2
  30,
  45,
  60,
];
export function xpToLevel(level: number): number | undefined {
  return XP_TABLE[level - 1];
}
export function readyToLevel(char: CharData): boolean {
  let needed_xp = xpToLevel(char.level + 1);
  if (needed_xp === undefined) {
    // at max level
    return false;
  }
  return char.xp >= needed_xp;
}

export function addItem(id: string, count: number): void {
  let { items } = myEnt().data;
  for (let ii = 0; ii < items.length; ++ii) {
    let item = items[ii];
    if (item.id === id) {
      item.count += count;
      return;
    }
  }
  items.push({
    id,
    count,
  });
}
