export const MAX_FIGHTS_PER_FLOOR = 10;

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

export const MAX_POTS = 2;
export const POTION_SIZE: TSMap<number> = {
  healpot: 20,
  skillpot: 10,
};

// element -> list by level
export type Milestone = {
  type: 'skill';
  id: SkillID;
} | {
  type: 'attr';
  id: 'atk' | 'def' | 'hp' | 'sp';
} | {
  type: 'spd';
};
export const MILESTONES: Milestone[][] = [
  // FIR
  [
    { type: 'skill', id: 'hasteone' }, // L3
    { type: 'skill', id: 'firaga' }, // L6
    { type: 'attr', id: 'def' }, // L9
    { type: 'skill', id: 'magicmissile' }, // L12
    { type: 'skill', id: 'mkfire' }, // L15
    { type: 'skill', id: 'fire1' }, // L18
    { type: 'skill', id: 'quickhit' }, // L21
    { type: 'skill', id: 'fire2' }, // L24
    { type: 'attr', id: 'atk' }, // L27
    { type: 'skill', id: 'meteor' }, // L30
  ],
  // ICE
  [
    { type: 'skill', id: 'ice' }, // L3
    { type: 'skill', id: 'slowall' }, // L6
    { type: 'attr', id: 'atk' }, // L9
    { type: 'skill', id: 'icega1' }, // L12
    { type: 'skill', id: 'buffdefall' }, // L15
    { type: 'skill', id: 'mkice' }, // L18
    { type: 'skill', id: 'buffdefone' }, // L21
    { type: 'skill', id: 'icega2' }, // L24
    { type: 'skill', id: 'mklight' }, // L27
    { type: 'skill', id: 'slowone' }, // L30
  ],
  // LIT
  [
    { type: 'skill', id: 'cureone' }, // L3
    { type: 'spd' }, // L6
    { type: 'skill', id: 'debuffdefall' }, // L9
    { type: 'skill', id: 'hasteall' }, // L12
    { type: 'skill', id: 'cureall' }, // L15
    { type: 'spd' }, // L18
    { type: 'skill', id: 'cureone2' }, // L21
    { type: 'skill', id: 'holy' }, // L24
    { type: 'skill', id: 'holaga' }, // L27
    { type: 'spd' }, // L30
  ],
  // DRK
  [
    { type: 'attr', id: 'hp' }, // L3
    { type: 'skill', id: 'blight' }, // L6
    { type: 'skill', id: 'buffatkall' }, // L9
    { type: 'attr', id: 'sp' }, // L12
    { type: 'skill', id: 'debuffatkone' }, // L15
    { type: 'skill', id: 'mkdark' }, // L18
    { type: 'skill', id: 'buffatkone' }, // L21
    { type: 'attr', id: 'sp' }, // L24
    { type: 'attr', id: 'def' }, // L27
    { type: 'skill', id: 'blightaga' }, // L30
  ],
];

import assert from 'assert';
import { Optional, TSMap } from 'glov/common/types';
import { clamp, lerp } from 'glov/common/util';
import { unreachable } from 'glov/common/verify';
import { myEnt } from './client_entities';
import { BaseBattleStats, CombatMechanicsState, disambiguate, EntCombatStats } from './combat';
import { CharData } from './entity_game_client';
import { playSound } from './play';
import { GameSoundID } from './sound_data';

const { abs, ceil, floor, max, min, pow, random, round } = Math;

export type SkillEffect = 'damage' | 'haste' | 'buff' | 'elem';

export type Team = 'enemies' | 'chars';

export type Skill = {
  id: SkillID;
  name: string;
  time: number;
  sp: number;
  targets: Team | 'self';
  targets_all?: boolean;
  elem?: number | null; // undefined = use char's; null = non-elemental
  value_scaled?: number; // scales by char's ATK vs DEF calculated damage
  value_flat?: number; // flat value to add to damage/etc
  value_elem?: number; // scales by char's elemental value
  attrib?: 'atk' | 'def' | 'spd';
  effect: SkillEffect;
  desc: string;
};

const MIN_ATTRIB = {
  atk: 1,
  def: 1,
  spd: -5,
};

function elementalAttack(
  elem: number | null,
  name: string,
  tier: number,
  targets_all: boolean,
  desc?: string
): Optional<Skill, 'id'> {
  let value_flat = 5 + tier * 5;
  if (targets_all) {
    value_flat -= 5;
  }
  value_flat = round(value_flat);
  let value_elem = 0.25;
  return {
    name,
    time: targets_all ? 10 : 8,
    sp: floor(tier),
    targets: 'enemies',
    targets_all,
    effect: 'damage',
    value_flat,
    value_elem,
    elem,
    desc: (elem === null ?
      `Deals NON-ELEMENTAL damage equal to ${value_flat}` :
      `Deals ${ELEMENT_NAMES[elem]} damage equal to ${value_flat} +` +
      ` ${ELEMENT_NAMES[elem]}&nbsp;Affinity&nbsp;/&nbsp;4`) +
      (desc ? `\n\n[c=magenta]${desc}[/c]` : ''),
  };
}
const SKILLSpre = {
  basic: {
    name: 'Basic Attack',
    time: 6,
    sp: 0,
    targets: 'enemies',
    effect: 'damage',
    value_scaled: 1,
    desc: '',
  },
  quickhit: {
    name: 'Quick Hit',
    time: 2,
    sp: 1,
    targets: 'enemies',
    effect: 'damage',
    value_scaled: 1,
    desc: 'A quick hit dealing full attack damage in greatly reduced time to a single' +
      ' enemy.\n\n[c=magenta]And again!  And again!',
  },
  hasteall: {
    name: 'Hastega',
    time: 6,
    sp: 1,
    targets: 'chars',
    targets_all: true,
    effect: 'haste',
    value_flat: 3,
    desc: 'Speed up all allies\' next action by 3[img=clock-cyan].\n\n[c=magenta]"We' +
      ' could all keep casting this all day!"[/c]',
  },
  hasteone: {
    name: 'Haste',
    time: 6,
    sp: 1,
    targets: 'chars',
    effect: 'haste',
    value_flat: 6,
    desc: 'Speed up one ally\'s next action by 6[img=clock-cyan].\n\n[c=magenta]Literally' +
      ' light a fire under them to get them moving quicker.',
  },

  firaga: elementalAttack(ELEMENT.FIRE, 'Firaga', 1, true),
  magicmissile: elementalAttack(null, 'Magic Missal', 2, false,
    'Throw a textbook at your foe.  Those things are heavy.'),
  fire1: elementalAttack(ELEMENT.FIRE, 'Fire I', 2.33, false),
  fire2: elementalAttack(ELEMENT.FIRE, 'Fire II', 3, false),
  meteor: elementalAttack(null, 'Meteo', 4.5, true),
  ice: elementalAttack(ELEMENT.ICE, 'Ice I', 1, false),
  icega1: elementalAttack(ELEMENT.ICE, 'Icega I', 2, true),
  icega2: elementalAttack(ELEMENT.ICE, 'Icega II', 3, true),
  holy: elementalAttack(ELEMENT.LIGHT, 'Holy', 2.75, false),
  holaga: elementalAttack(ELEMENT.LIGHT, 'Holaga', 3.25, true),
  blight: elementalAttack(ELEMENT.DARK, 'Blight', 1, false),
  blightaga: elementalAttack(ELEMENT.DARK, 'Blightaga', 3.5, true),

  slowall: {
    name: 'Slow All',
    time: 5,
    sp: 1,
    targets: 'enemies',
    targets_all: true,
    effect: 'haste',
    value_flat: -2,
    desc: 'Slow down all enemies\'s next actions by 2[img=clock-cyan].\n\n[c=magenta]This' +
      ' slight reprieve may be what you need to survive.[/c]',
  },
  slowone: {
    name: 'Stop',
    time: 7,
    sp: 2,
    targets: 'enemies',
    effect: 'haste',
    value_flat: -6,
    desc: 'Slow down one enemy\'s next actions by 6[img=clock-cyan].\n\n[c=magenta]If' +
      ' you try that again, I\'ll just do this again.[/c]',
  },
  cureone: {
    name: 'Cure I',
    time: 6,
    sp: 1,
    targets: 'chars',
    effect: 'damage',
    value_flat: -20,
    elem: null,
    desc: 'Heals an ally for 20 HP.',
  },
  cureall: {
    name: 'Curaga',
    time: 10,
    sp: 2,
    targets: 'chars',
    targets_all: true,
    effect: 'damage',
    value_flat: -15,
    elem: null,
    desc: 'Heals all allies for 15 HP.',
  },
  cureone2: {
    name: 'Cure II',
    time: 8,
    sp: 3,
    targets: 'chars',
    effect: 'damage',
    value_flat: -50,
    elem: null,
    desc: 'Heals an ally for 50 HP.',
  },
  debuffdefall: {
    name: 'Discourage',
    time: 7,
    sp: 1,
    targets: 'enemies',
    targets_all: true,
    effect: 'buff',
    value_scaled: 0.5,
    attrib: 'def',
    desc: 'Reduces the DEF of all enemies by half.\n[c=magenta]Not a magical spell, but' +
      ' simply a skill employing cutting insults to make a foe question their resolve.[/c]',
  },
  buffatkone: {
    name: 'Boost',
    time: 9,
    sp: 2,
    targets: 'chars',
    effect: 'buff',
    attrib: 'atk',
    value_scaled: 2,
    desc: 'Doubles the ATK of one ally.\n\n[c=magenta]Training montage not included.[/c]',
  },
  buffatkall: {
    name: 'Encourage',
    time: 4,
    sp: 1,
    targets: 'chars',
    targets_all: true,
    effect: 'buff',
    attrib: 'atk',
    value_flat: 10,
    desc: 'Increases the ATK of all allies by 10.\n\n[c=magenta]Go team![/c]',
  },
  buffdefall: {
    name: 'Taunt',
    time: 5,
    sp: 2,
    targets: 'chars',
    targets_all: true,
    effect: 'buff',
    attrib: 'def',
    value_flat: 10,
    desc: 'Increases the DEF of all allies by 10.\n\n[c=magenta]Doesn\'t change' +
      ' who the enemy attacks, just distracts them as they do it.[/c]',
  },
  buffdefone: {
    name: 'Guard',
    time: 9,
    sp: 2,
    targets: 'chars',
    effect: 'buff',
    attrib: 'def',
    value_scaled: 2,
    desc: 'Doubles the DEF of one ally.\n\n[c=magenta]Who needs armor when you have friends?[/c]',
  },
  debuffatkone: {
    name: 'Weaken',
    time: 7,
    sp: 2,
    targets: 'enemies',
    effect: 'buff',
    attrib: 'atk',
    value_scaled: 0.5,
    desc: 'Reduces the ATK of an enemy by half.\n\n[c=magenta]Employs the power' +
      ' of hypnosis to convince the foe they are weaker than they are.[/c]',
  },

  mkfire: {
    name: 'Enflame',
    time: 9,
    sp: 1,
    targets: 'enemies',
    effect: 'elem',
    elem: ELEMENT.FIRE,
    desc: `Changes an enemy's elemental affinity to ${ELEMENT_NAMES[ELEMENT.FIRE]}` +
      '\n\n[c=magenta]...by setting them on fire.[/c]',
  },
  mkice: {
    name: 'Enice',
    time: 9,
    sp: 1,
    targets: 'enemies',
    effect: 'elem',
    elem: ELEMENT.ICE,
    desc: `Changes an enemy's elemental affinity to ${ELEMENT_NAMES[ELEMENT.ICE]}` +
      '\n\n[c=magenta]...by freezing their bank accounts.[/c]',
  },
  mklight: {
    name: 'Enlight',
    time: 9,
    sp: 1,
    targets: 'enemies',
    effect: 'elem',
    elem: ELEMENT.LIGHT,
    desc: `Changes an enemy's elemental affinity to ${ELEMENT_NAMES[ELEMENT.LIGHT]}` +
      '\n\n[c=magenta]...by showing them the light of true faith.',
  },
  mkdark: {
    name: 'Endark',
    time: 9,
    sp: 1,
    targets: 'enemies',
    effect: 'elem',
    elem: ELEMENT.DARK,
    desc: `Changes an enemy's elemental affinity to ${ELEMENT_NAMES[ELEMENT.DARK]}.` +
      '\n\n[c=magenta]Who turned out the lights?[/c]',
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
  let skill = SKILLS.basic;
  return {
    ...skill,
    time: max(1, skill.time - char.spd),
  };
}

export function skillsGet(char: CharData): Skill[] {
  let { elems } = char;
  let ret: Skill[] = [];
  let elemorder = [0, 1, 2, 3];
  elemorder.sort((a, b) => {
    let va = elems[a];
    let vb = elems[b];
    if (va > vb || va === vb && a < b) {
      return -1;
    } else {
      return 1;
    }
  });
  for (let elemi = 0; elemi < 4; ++elemi) {
    let elem = elemorder[elemi];
    let v = elems[elem];
    let milestone_list = MILESTONES[elem];
    for (let ii = 0; ii < floor(v / 3); ++ii) {
      let bonus = milestone_list[ii];
      if (bonus.type === 'skill') {
        ret.push(SKILLS[bonus.id]);
      }
    }
  }
  return ret;
}

export function skillFrom(skill: Skill): null | { level: number; elem: number } {
  for (let elem = 0; elem < MILESTONES.length; ++elem) {
    let milestone_list = MILESTONES[elem];
    for (let ii = 0; ii < milestone_list.length; ++ii) {
      let bonus = milestone_list[ii];
      if (bonus.type === 'skill' && bonus.id === skill.id) {
        return {
          level: (ii + 1) * 3,
          elem,
        };
      }
    }
  }
  return null;
}

const MILESTONE_ATTR_BONUS = 3;

export function milestoneOneline(ms: Milestone): string {
  if (ms.type === 'skill') {
    return `SKILL: [c=cyansh]${SKILLS[ms.id].name}[/c]`;
  } else if (ms.type === 'attr') {
    return `[c=cyansh]+${MILESTONE_ATTR_BONUS} ${ms.id.toUpperCase()}[/c]`;
  } else if (ms.type === 'spd') {
    return '-1[img=clock-cyan] for basic attack';
  } else {
    unreachable(ms);
    return 'unknown';
  }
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
  if (!scalar) {
    return 0;
  }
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
    if (skill.value_flat! > 0) {
      if (thing.t <= state.t) {
        return false;
      }
    }
  }

  if (skill.effect === 'elem') {
    if (thing.elem === skill.elem) {
      return false;
    }
  }

  if (skill.effect === 'damage' && skill.value_flat && skill.value_flat < 0) {
    // healing
    if (thing.hp === thing.hp_max) {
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

// Only for player-initiated skills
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

  let party_char = myEnt().data.party[char_idx];
  assert(party_char);

  char.sp -= skill.sp;

  let sound: GameSoundID | null = null;

  for (let ii = 0; ii < targets.length; ++ii) {
    let target_info = targets[ii];
    let target = target_info[2];
    let target_name = disambiguate(target_info[0], target_info[1]);
    if (skill.effect === 'damage') { // also healing
      let eff_elem: null | number;
      if (skill.elem === null) {
        // no bonus
        eff_elem = null;
      } else if (typeof skill.elem === 'number') {
        eff_elem = skill.elem;
      } else {
        // use character
        eff_elem = char.elem;
      }
      let bonus = 1;
      if (eff_elem !== null) {
        bonus = elemBonus(eff_elem, target.elem);
        if (bonus > 1) {
          sound = 'hit_double';
        } else if (bonus < 1) {
          if (!sound) {
            sound = 'hit_half';
          }
        } else {
          if (!sound || sound === 'hit_half') {
            sound = 'hit';
          }
        }
      } else {
        sound = 'hit';
      }
      if (skill.value_flat && skill.value_flat < 0) {
        // healing
        sound = 'heal';
      }
      let damage_raw_scale = skill.value_scaled || 0;
      let damage = damageRaw(char.atk, target.def, bonus * damage_raw_scale) +
        floor(bonus * ((skill.value_flat || 0) +
         (skill.value_elem || 0) * (eff_elem === null ? 0 : party_char.elems[eff_elem])));
      target.hp = clamp(target.hp - damage, 0, target.hp_max);
      let msg_end: undefined | string;
      if (!target.hp) {
        msg_end = `${target_name} DIES!`;
      }
      results.push({
        type: 'damage',
        team: target_info[0],
        who: target_info[1],
        msg_start: `${disambiguate('chars', char_idx)} ${damage < 0 ? '[c=cyansh]heals[/c]' : 'hits'}` +
          ` ${target_name} for [c=damage]${abs(damage)}[/c]` +
          (bonus !== 1 ? ` (x${bonus})` : ''),
        msg_end,
        value: damage,
      });
    } else if (skill.effect === 'haste') {
      sound = skill.targets === 'enemies' ? 'slow' : 'haste';
      assert(skill.value_flat);
      target.t = max(state.t, target.t - skill.value_flat);
      if (target.t === char.t) {
        // ensure we're still ahead of the target
        if (target.tiebreak < char.tiebreak) {
          let temp = char.tiebreak;
          char.tiebreak = target.tiebreak;
          target.tiebreak = temp;
        }
      }
    } else if (skill.effect === 'elem') {
      sound = 'mkelem';
      assert(typeof skill.elem === 'number');
      target.elem = skill.elem;
    } else if (skill.effect === 'buff') {
      sound = skill.targets === 'enemies' ? 'debuff' : 'buff';
      let attrib = skill.attrib;
      assert(attrib);
      let v = target[attrib];
      let orig_v = v;
      if (skill.value_flat) {
        v += skill.value_flat;
      }
      if (skill.value_scaled) {
        v *= skill.value_scaled;
        if (skill.value_scaled < 1) {
          v = floor(v);
        } else {
          v = ceil(v);
        }
      }
      v = max(MIN_ATTRIB[attrib], v);
      target[attrib] = v;
      let is_buff = target_info[0] === 'chars';
      results.push({
        type: 'buff',
        team: target_info[0],
        who: target_info[1],
        msg_start: `${disambiguate('chars', char_idx)} ${is_buff ? '[c=cyansh]buffs[/c]' : 'debuffs'}` +
          ` ${target_name}'s ${attrib.toUpperCase()} by [c=damage]${abs(orig_v - v)}[/c]`,
        value: abs(orig_v - v) * (is_buff ? 1 : -1),
      });
    } else {
      unreachable(skill.effect);
    }
  }

  if (sound) {
    playSound(sound);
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
  let ret = {
    name: char.name,
    level: char.level,
    hp: 20 + char.level * 20 + char.elems[ELEMENT.LIGHT],
    sp: 4 + char.level * 2 + floor(char.elems[ELEMENT.FIRE] * 0.5),
    atk: 6 + char.level * 4 + char.elems[ELEMENT.DARK],
    def: 6 + char.level * 4 + char.elems[ELEMENT.ICE],
    spd: 0,
    elem,
  };

  if (char.char_type === 'hero') {
    ret.hp += char.level * 20;
  }

  for (let elem_idx = 0; elem_idx < 4; ++elem_idx) {
    let v = char.elems[elem_idx];
    let milestone_list = MILESTONES[elem_idx];
    for (let ii = 0; ii < floor(v / 3); ++ii) {
      let bonus = milestone_list[ii];
      if (bonus.type === 'attr') {
        ret[bonus.id] += MILESTONE_ATTR_BONUS;
      } else if (bonus.type === 'spd') {
        ret.spd++;
      }
    }
  }

  return ret;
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
  8, // to get to level 2
  8*2,
  8*3,
  8*4,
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

export function maxElementalAffinity(level: number): number {
  return min(level * 10, 30);
}

export function addItem(id: string, count: number): void {
  if (!count) {
    return;
  }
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
