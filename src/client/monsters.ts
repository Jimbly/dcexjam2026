import { BaseBattleStats } from './combat';

export type MonsterDef = BaseBattleStats & {
  id: string;
};

export const MONSTERS: MonsterDef[] = [];

let elem = 0;
for (let level = 1; level < 4; ++level) {
  // eslint-disable-next-line no-loop-func
  function push(name: string, override: Partial<MonsterDef>): void {
    MONSTERS.push({
      id: `l${level}${name.toLowerCase()}`,
      name: `${name} L${level}`,
      level,
      hp: 10 * level,
      sp: 0,
      atk: 2 + level * 6,
      def: 2 + level * 6,
      elem: elem % 4,
      spd: 0,
      ...override
    });
    ++elem;
  }
  push('Normal', {});
  push('Armored', {
    def: 2 + level * 10,
  });
  push('Tough', {
    hp: 14 * level,
  });
  push('Sharp', {
    atk: 2 + level * 10,
  });
  push('Fast', {
    hp: 8 * level,
    spd: 2,
  });
}
