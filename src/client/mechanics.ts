import assert from 'assert';
import { Optional } from 'glov/common/types';
import { unreachable } from 'glov/common/verify';
import { CombatMechanicsState, EntCombatStats } from './combat';
import { randInt } from './play';

const { max } = Math;

export type SkillID = 'basic' | 'quickhit' | 'hasteall';
export type SkillEffect = 'damage' | 'haste';

export type Team = 'enemies' | 'chars';

export type Skill = {
  id: SkillID;
  name: string;
  time: number;
  sp: number;
  targets: Team | 'self';
  targets_all?: boolean;
  effect: SkillEffect;
  desc: string;
};

const SKILLSpre: Record<SkillID, Optional<Skill, 'id'>> = {
  basic: {
    name: 'Basic Attack',
    time: 5,
    sp: 0,
    targets: 'enemies',
    effect: 'damage',
    desc: '',
  },
  quickhit: {
    name: 'Quick Hit',
    time: 3,
    sp: 1,
    targets: 'enemies',
    effect: 'damage',
    desc: 'A quick hit dealing full damage in reduced time to a single enemy.',
  },
  hasteall: {
    name: 'Haste All',
    time: 5,
    sp: 1,
    targets: 'chars',
    targets_all: true,
    effect: 'haste',
    desc: 'Speed up all allies\' next action by 2[img=clock-cyan].',
  },
};
{
  let id: SkillID;
  for (id in SKILLSpre) {
    SKILLSpre[id].id = id;
  }
}
const SKILLS = SKILLSpre as Record<SkillID, Skill>;

export function skillGetBasic(char: EntCombatStats): Skill {
  return SKILLS.basic;
}

export function skillsGet(char: EntCombatStats): Skill[] {
  return [SKILLS.quickhit, SKILLS.hasteall];
}

export type SkillResult = {
  type: 'damage' | 'message' | 'buff';
  team: Team;
  who: number;
  msg_start?: string;
  msg_end?: string;
  value: number;
};

function isValidTarget(skill: Skill, thing: EntCombatStats): boolean {
  if (!thing.hp) {
    return false;
  }

  if (skill.effect === 'haste') {
    // time must not be already be current
  }

  return true;
}

export function skillApply(
  state: CombatMechanicsState,
  char: EntCombatStats,
  char_idx: number,
  skill: Skill,
  target_idx: number
): SkillResult[] {
  let results: SkillResult[] = [];
  let targets: ['enemies'|'chars', number, EntCombatStats][] = [];

  if (skill.targets === 'self') {
    targets.push(['chars', char_idx, char]);
  } else {
    assert(skill.targets === 'enemies' || skill.targets === 'chars');
    let list = state[skill.targets];
    if (skill.targets_all) {
      for (let ii = 0; ii < list.length; ++ii) {
        let ent = list[ii];
        if (ent && isValidTarget(skill, ent)) {
          targets.push([skill.targets, ii, ent]);
        }
      }
    } else {
      let ent = list[target_idx];
      assert(ent && isValidTarget(skill, ent));
      targets.push([skill.targets, target_idx, ent]);
    }
  }

  char.sp -= skill.sp;

  for (let ii = 0; ii < targets.length; ++ii) {
    let target = targets[ii];
    if (skill.effect === 'damage') {
      let damage = 1 + randInt(3);
      let stats = target[2];
      stats.hp = max(0, stats.hp - damage);
      let msg_end: undefined | string;
      if (!stats.hp) {
        msg_end = `${stats.name} (${target[1] + 1}) DIES!`;
      }
      results.push({
        type: 'damage',
        team: target[0],
        who: target[1],
        msg_start: `${char.name} (${char_idx + 1}) hits` +
          ` ${stats.name} (${target[1] + 1}) for ${damage}`,
        msg_end,
        value: damage,
      });
    } else if (skill.effect === 'haste') {
      // TODO: needs refactor of stats and time and combat state
    } else {
      unreachable(skill.effect);
    }
  }

  return results;
}
