import assert from 'assert';
import { Optional, TSMap } from 'glov/common/types';
import { unreachable } from 'glov/common/verify';
import { CombatMechanicsState, EntCombatStats } from './combat';
import { randInt } from './play';

const { max, round } = Math;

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
  effect: SkillEffect;
  desc: string;
};

const SKILLSpre = {
  basic: {
    name: 'Basic Attack',
    time: 5,
    sp: 0,
    targets: 'enemies',
    effect: 'damage',
    value: 1,
    desc: '',
  },
  quickhit: {
    name: 'Quick Hit',
    time: 3,
    sp: 1,
    targets: 'enemies',
    effect: 'damage',
    value: 1,
    desc: 'A quick hit dealing full damage in reduced time to a single enemy.',
  },
  hasteall: {
    name: 'Haste All',
    time: 5,
    sp: 1,
    targets: 'chars',
    targets_all: true,
    effect: 'haste',
    value: 2,
    desc: 'Speed up all allies\' next action by 2[img=clock-cyan].',
  },
  hasteone: {
    name: 'Haste',
    time: 5,
    sp: 1,
    targets: 'chars',
    effect: 'haste',
    value: 5,
    desc: 'Speed up one ally\'s next action by 5[img=clock-cyan].',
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
      let damage = round((1 + randInt(3)) * (skill.value || 1));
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
          ` ${target.name} (${target_info[1] + 1}) for ${damage}`,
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
