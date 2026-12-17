export const MONSTERS: MonsterDef[] = [];

import assert from 'assert';
import { BaseBattleStats } from './combat';
import { crawlerGameState } from './crawler_play';
import { randInt } from './play';

const { floor, random } = Math;

export type MonsterDef = BaseBattleStats & {
  id: string;
};

let elem = 0;
function push(level: number, name: string, override: Partial<MonsterDef>): void {
  MONSTERS.push({
    id: `l${level}${name.toLowerCase()}`,
    name,
    level,
    hp: 10 * level,
    sp: 0,
    atk: 4 + level * 8,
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
    hp: 14 * level,
  });
  push(level, 'Wergg', {
    atk: 2 + level * 14,
  });
  push(level, 'Rabbegg', {
    hp: 8 * level,
    spd: 2,
  });
  for (level = 2; level < 4; ++level) {
    push(level, 'Normal', {});
    push(level, 'Armored', {
      def: 2 + level * 10,
    });
    push(level, 'Tough', {
      hp: 14 * level,
    });
    push(level, 'Sharp', {
      atk: 4 + level * 12,
    });
    push(level, 'Fast', {
      hp: 8 * level,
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
