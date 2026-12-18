export const MONSTERS: MonsterDef[] = [];

import assert from 'assert';
import { BaseBattleStats } from './combat';
import { crawlerGameState } from './crawler_play';
import { randInt } from './play';

const { floor, random, round } = Math;

export type MonsterDef = BaseBattleStats & {
  id: string;
};

const MONSTER_HP = [
  0, 10, 25, 40, 60,
];
let elem = 0;
function push(level: number, name: string, override: Partial<MonsterDef>): void {
  MONSTERS.push({
    id: `l${level}${name.toLowerCase()}`,
    name,
    level,
    hp: MONSTER_HP[level],
    sp: 0,
    atk: 2 + level * 9,
    def: 2 + level * 6,
    elem: elem % 4,
    spd: 0,
    ...override
  });
  ++elem;
}
{
  let level = 1;
  push(level, 'Eggoblin', {});
  push(level, 'Turtlegg', {
    def: 2 + level * 10,
  });
  push(level, 'Eggbear', {
    hp: round(1.4 * MONSTER_HP[level]),
  });
  push(level, 'Wergg', {
    atk: 2 + level * 14,
  });
  push(level, 'Rabbegg', {
    hp: round(0.8 * MONSTER_HP[level]),
    spd: 2,
  });
  for (level = 2; level <= 4; ++level) {
    push(level, 'Normal', {});
    push(level, 'Armored', {
      def: 2 + level * 10,
    });
    push(level, 'Tough', {
      hp: round(1.4 * MONSTER_HP[level]),
    });
    push(level, 'Sharp', {
      atk: 2 + level * 14,
    });
    push(level, 'Fast', {
      hp: round(0.8 * MONSTER_HP[level]),
      spd: 2,
    });
  }
}

export function randomMonster(level: number): number {
  let opts = [];
  for (let ii = 0; ii < MONSTERS.length; ++ii) {
    let mon = MONSTERS[ii];
    if (mon.level === level) {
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

export function getEncounter(name: string): number[] {
  // default
  let count = 2 + floor(random() * random() * 3);
  let level = Number(crawlerGameState().level?.props?.level || '1');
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
