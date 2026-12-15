import assert from 'assert';
import { Optional } from 'glov/common/types';
import { unreachable } from 'glov/common/verify';
import { CombatMechanicsState, EnemyStats } from './combat';
import { CharData } from './entity_game_client';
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

export function skillGetBasic(char: CharData): Skill {
  return SKILLS.basic;
}

export function skillsGet(char: CharData): Skill[] {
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

function isValidTarget(skill: Skill, thing: CharData | EnemyStats): boolean {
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
  char: CharData,
  char_idx: number,
  skill: Skill,
  target_idx: number
): SkillResult[] {
  let results: SkillResult[] = [];
  let targets: ['enemies'|'chars', number, CharData | EnemyStats][] = [];
  let { chars, enemies } = state;

  if (skill.targets_all) {
    if (skill.targets === 'enemies') {
      for (let ii = 0; ii < enemies.length; ++ii) {
        let enemy = enemies[ii];
        if (isValidTarget(skill, enemy)) {
          targets.push(['enemies', ii, enemy]);
        }
      }
    } else {
      for (let ii = 0; ii < chars.length; ++ii) {
        let char_info = chars[ii];
        if (char_info && char_info.char && isValidTarget(skill, char_info.char)) {
          targets.push(['chars', ii, char_info.char]);
        }
      }
    }
  } else if (skill.targets === 'self') {
    targets.push(['chars', char_idx, char]);
  } else {
    if (skill.targets === 'enemies') {
      let enemy = enemies[target_idx];
      assert(isValidTarget(skill, enemy));
      targets.push(['enemies', target_idx, enemy]);
    } else {
      let char_info = chars[target_idx];
      assert(char_info && char_info.char && isValidTarget(skill, char_info.char));
      targets.push(['chars', target_idx, char_info.char]);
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
