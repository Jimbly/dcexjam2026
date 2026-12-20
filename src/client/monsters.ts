export const MONSTERS: MonsterDef[] = [];

import assert from 'assert';
import { TSMap } from 'glov/common/types';
import { BaseBattleStats } from './combat';
import { crawlerGameState } from './crawler_play';
import { ELEMENT } from './mechanics';
import { randInt } from './play';

const { floor, random, round } = Math;

export type MonsterDef = BaseBattleStats & {
  id: string;
};

const MONSTER_HP = [
  0, 10, 25, 40, 60, 90, 120
];
let bylevel: TSMap<number> = {};
function push(
  level: number, name: string,
  special: 'normal' | 'armored' | 'tough' | 'sharp' | 'fast' | 'boss',
  elem: number,
  override?: Partial<MonsterDef>
): void {
  let lookuplevel = level;
  if (special === 'boss') {
    lookuplevel += 10;
  }
  let bl = (bylevel[lookuplevel] || 0);
  bylevel[lookuplevel] = bl + 1;
  let bossmult = special === 'boss' ?
    level > 2 ? 3 : 1 :
    1;
  MONSTERS.push({
    id: `l${level}${special === 'boss' ? 'boss' : ''}${String.fromCharCode('a'.charCodeAt(0) + bl)}`,
    name,
    level,
    hp: round(MONSTER_HP[level] * (
      special === 'tough' ? 1.4 :
      special === 'fast' ? 0.8 :
      special === 'boss' ? 2 * bossmult :
      1.0)),
    sp: 0,
    atk:
      special === 'sharp' ? 2 + level * 14 :
      special === 'boss' ? 2 + level * 10 + 10 * bossmult :
      2 + level * 9,
    def: 2 + level * (special === 'armored' ? 10 : special === 'boss' ? 8 : 6) + 10 * bossmult,
    elem,
    spd: special === 'fast' ? 2 :
      special === 'boss' ? 1 :
      0,
    ...override
  });
  ++elem;
}
push(1, 'Gobegglin', 'normal', ELEMENT.FIRE); // l1a
push(1, 'Turtlegg', 'armored', ELEMENT.ICE); // l1b
push(1, 'Eggbear', 'tough', ELEMENT.LIGHT); // l1c
push(1, 'Saheggin', 'sharp', ELEMENT.DARK); // l1d
push(1, 'Rabbegg', 'fast', ELEMENT.LIGHT); // l1e

push(2, 'Slimegg', 'normal', ELEMENT.FIRE); // l2a
push(2, 'Lizegg', 'armored', ELEMENT.ICE); // l2b
push(2, 'Egglephant', 'tough', ELEMENT.LIGHT); // l2c
push(2, 'Wergg', 'sharp', ELEMENT.FIRE); // l2d
push(2, 'Shreggker', 'fast', ELEMENT.DARK); // l2e
push(2, 'Dreggk', 'normal', ELEMENT.ICE); // l2f
push(2, 'Rinaldo', 'boss', ELEMENT.ICE); // l2bossa
push(2, 'Humphrey', 'boss', ELEMENT.DARK); // l2bossb

push(3, 'Goreggon', 'normal', ELEMENT.DARK); // l3a
push(3, 'Manticegg', 'armored', ELEMENT.ICE); // l3b
push(3, 'Eggre', 'tough', ELEMENT.LIGHT); // l3c
push(3, 'Kerbeggos', 'sharp', ELEMENT.FIRE); // l3d
push(3, 'Scorpegg', 'fast', ELEMENT.DARK); // l3e
push(3, 'Lamegga', 'normal', ELEMENT.ICE); // l3f
push(3, 'Sam', 'boss', ELEMENT.FIRE); // l3bossa
push(3, 'Ritualist', 'boss', ELEMENT.DARK); // l3bossb
push(3, 'Eggraga', 'boss', ELEMENT.DARK); // l3bossc
push(3, 'Eggidna', 'boss', ELEMENT.ICE); // l3bossd

push(4, 'Chimegga', 'normal', ELEMENT.LIGHT);  // l4a
push(4, 'Hydregga', 'armored', ELEMENT.FIRE);  // l4b
push(4, 'Meggaldon', 'tough', ELEMENT.ICE);  // l4c
push(4, 'Egghoul', 'sharp', ELEMENT.DARK);  // l4d
push(4, 'Dreggon', 'fast', ELEMENT.LIGHT);  // l4e
push(4, 'Ritualara', 'boss', ELEMENT.LIGHT); // l4bossa
push(4, 'Apothecari', 'boss', ELEMENT.FIRE); // l4bossb
push(5, 'Ritualaga', 'boss', ELEMENT.DARK); // l5bossa
push(6, 'Vorpalegg', 'boss', ELEMENT.ICE, { // l6bossa
  hp: 2000,
  atk: 300,
  def: 300,
  spd: 1
});

export function randomMonster(level: number): number {
  let opts = [];
  for (let ii = 0; ii < MONSTERS.length; ++ii) {
    let mon = MONSTERS[ii];
    if (mon.level === level && !mon.id.includes('boss')) {
      opts.push(ii);
    }
  }
  return opts[randInt(opts.length)];
}

export function monsterById(monid: string): MonsterDef {
  for (let ii = 0; ii < MONSTERS.length; ++ii) {
    let mondef = MONSTERS[ii];
    if (mondef.id === monid) {
      return mondef;
    }
  }
  assert(false);
}

export function monsterByLevelAndElem(level: number, elem: number): MonsterDef {
  for (let ii = 0; ii < MONSTERS.length; ++ii) {
    let mondef = MONSTERS[ii];
    if (mondef.level === level && mondef.elem === elem) {
      return mondef;
    }
  }
  assert(false);
}

export function getEncounterForLevel(): number[] {
  let level = Number(crawlerGameState().level?.props?.level || '1');
  let count = 2 + floor(random() * random() * (level <= 2 ? 3 : level < 3.5 ? 4 : 3));
  let ret = [];
  for (let ii = 0; ii < count; ++ii) {
    let eff_level = floor(level);
    if (eff_level !== level) {
      if (random() < level - eff_level) {
        eff_level++;
      }
    }
    ret.push(randomMonster(eff_level));
  }
  return ret;
}

export function getEncounterForIDs(ids: string[]): number[] {
  return ids.map(monsterById).map(function (mondef) {
    return MONSTERS.indexOf(mondef);
  });
}
