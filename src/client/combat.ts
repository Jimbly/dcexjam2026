import assert from 'assert';
import { AnimationSequencer, animationSequencerCreate } from 'glov/client/animation';
import { autoAtlas } from 'glov/client/autoatlas';
import { blend } from 'glov/client/blend';
import { setState } from 'glov/client/engine';
import { ALIGN, Font } from 'glov/client/font';
import { keyDownEdge, KEYS } from 'glov/client/input';
import { markdownAuto } from 'glov/client/markdown';
import { musicSet } from 'glov/client/music';
import { drawRect, uiGetFont } from 'glov/client/ui';
import { shuffleArray } from 'glov/common/rand_alea';
import { myEnt } from './client_entities';
import { CharData } from './entity_game_client';
import { FONT_HEIGHT, game_height, game_width } from './globals';
import { doRepalette, repaletteToggle } from './main';
import { palette, palette_font } from './palette';
import { drawHealthBar, minibar, randInt } from './play';
import {
  COLOR_BLACK,
  COLOR_CYAN,
  COLOR_MAGENTA,
  COLOR_WHITE,
  style_black,
  style_dead,
  style_white,
  style_white_shadow,
} from './styles';

const { floor, max } = Math;

type EnemyStats = {
  name: string;
  hp: number;
  hp_max: number;
  elem: number;
  t: number;
  tiebreak: number;
  attacking: boolean;
};

type CharState = {
  char: CharData | null;
  t: number;
  tiebreak: number;
  defending: boolean;
};

type CombatState = {
  active_player: number;
  enemies: EnemyStats[];
  chars: CharState[];
  t: number;
  shift_px: number;
  counter: number;
  msgs: string[];
};

let anim: AnimationSequencer | null;

const COMBAT_TICK_TIME = 17;

let font: Font;
let combat_state: CombatState;

function drawPartyList(): void {
  let { data } = myEnt();
  let { party } = data;
  let { active_player, chars } = combat_state;
  let x0 = 164;
  let y = 3;
  let cw = [
    12, 1,
    76, 2,
    20, 5,
    15, 2,
    19, 2
  ];
  let cx = [x0];
  for (let ii = 1; ii < cw.length; ++ii) {
    cx[ii] = cx[ii-1] + cw[ii-1];
  }
  let x1 = cx[cx.length - 1] + cw[cw.length - 1];
  let header = {
    color: palette_font[COLOR_CYAN],
    y,
    align: ALIGN.HCENTER,
  };
  font.draw({
    ...header,
    x: cx[2],
    w: cw[2],
    text: 'PARTY',
  });
  font.draw({
    ...header,
    x: cx[4],
    w: cw[4],
    text: 'HP',
  });
  font.draw({
    ...header,
    x: cx[6],
    w: cw[6],
    text: 'SP',
  });
  y += FONT_HEIGHT;
  for (let ii = 0; ii < party.length; ++ii) {
    let char = party[ii];
    let char_info = chars[ii];
    font.draw({
      text: `${ii+1}`,
      color: palette_font[COLOR_CYAN],
      x: cx[0],
      w: cw[0],
      y,
      align: ALIGN.HCENTER,
    });
    if (char) {
      let active = ii === active_player;
      let { name, hp, hp_max, sp, sp_max } = char;
      let { defending } = char_info;
      if (hp) {
        autoAtlas('ui', active ? 'token-player-active' : 'token-player').draw({
          x: cx[0],
          y: y - 1,
          w: 12, h: 11,
        });
      }
      font.draw({
        text: name,
        style: active ? style_black : hp ? style_white : style_dead,
        x: cx[2],
        y,
      });
      if (active) {
        drawRect(x0-1, y - 1, x1, y + 10, Z.UI - 1, palette[COLOR_WHITE]);
      } else if (defending) {
        drawRect(x0-1, y - 1, x1, y + 10, Z.UI - 1, palette[COLOR_MAGENTA]);
      }
      hp = floor(blend(`php${ii}`, hp));
      if (hp) {
        font.draw({
          text: `${hp}`,
          color: palette_font[hp === hp_max ? COLOR_CYAN : defending ? COLOR_BLACK : COLOR_MAGENTA],
          x: cx[4],
          w: cw[4],
          y,
          align: ALIGN.HCENTER,
        });
        minibar(cx[4], y + 9, cw[4], hp, hp_max);
        font.draw({
          text: `${sp}`,
          color: palette_font[sp === sp_max ? COLOR_CYAN : defending ? COLOR_BLACK : COLOR_MAGENTA],
          x: cx[6],
          w: cw[6],
          y,
          align: ALIGN.HCENTER,
        });
        minibar(cx[6], y + 9, cw[6], sp, sp_max);
      } else {
        font.draw({
          text: 'DEAD',
          style: style_dead,
          x: cx[4],
          w: cw[4] + cw[5] + cw[6],
          y,
          align: ALIGN.HCENTER,
        });
      }
    } else {
      font.draw({
        text: '<EMPTY SLOT>',
        color: palette_font[COLOR_MAGENTA],
        x: cx[2],
        y,
        w: x1 - cx[2],
        align: ALIGN.HCENTER,
      });
    }
    y += 12;
  }
}

function drawEnemyList(): void {
  let { enemies } = combat_state;
  let x0 = 5;
  let y = 33;

  let cw = [
    12, 1,
    103, 2,
    16, 2,
    20,
  ];
  let cx = [x0];
  for (let ii = 1; ii < cw.length; ++ii) {
    cx[ii] = cx[ii-1] + cw[ii-1];
  }
  let x1 = cx[cx.length - 1] + cw[cw.length - 1];

  font.draw({
    text: ' ENEMIES',
    x: x0, y,
    color: palette_font[COLOR_MAGENTA],
  });
  y += 12;
  for (let ii = 0; ii < enemies.length; ++ii) {
    let enemy = enemies[ii];
    let { name, hp, hp_max, attacking } = enemy;
    if (attacking) {
      drawRect(x0 - 1, y - 1, x1, y + 10, Z.UI - 1, palette[COLOR_MAGENTA]);
    }
    if (hp) {
      autoAtlas('ui', 'token-enemy').draw({
        x: cx[0],
        y: y - 1,
        w: 12, h: 11,
      });
      font.draw({
        text: `${ii+1}`,
        color: palette_font[COLOR_MAGENTA],
        x: cx[0],
        w: cw[0],
        y,
        align: ALIGN.HCENTER,
      });
    }
    font.draw({
      text: name,
      style: hp ? style_white_shadow : style_dead,
      x: cx[2],
      y,
    });
    if (hp) {
      drawHealthBar(cx[4], y, Z.UI, cw[4], 9, hp, hp_max, false);
      // font.draw({
      //   text: `${hp}`,
      //   color: palette_font[hp === hp_max ? COLOR_CYAN : COLOR_MAGENTA],
      //   x: cx[4],
      //   w: cw[4],
      //   y,
      //   align: ALIGN.HCENTER,
      // });
      // minibar(cx[4], y + 9, cw[4], hp, hp_max);
    }
    y += 12;
  }
}

let order: ['enemies' | 'chars', number][];
function orderEnts(): void {
  let { enemies, chars, t } = combat_state;
  order = [];
  for (let ii = 0; ii < enemies.length; ++ii) {
    let enemy = enemies[ii];
    if (enemy.hp) {
      order.push(['enemies', ii]);
    }
  }
  for (let ii = 0; ii < chars.length; ++ii) {
    let info = chars[ii];
    if (info.char && info.char.hp) {
      order.push(['chars', ii]);
    }
  }
  order.sort(function (a, b) {
    let elema = combat_state[a[0]][a[1]];
    let elemb = combat_state[b[0]][b[1]];
    let dt = elema.t - elemb.t;
    if (dt) {
      return dt;
    }
    return elema.tiebreak - elemb.tiebreak;
  });
  if (order[0][0] === 'chars' && chars[order[0][1]].t === t) {
    combat_state.active_player = order[0][1];
  } else {
    combat_state.active_player = -1;
  }
}

const TICK_W = {
  'tick-none': 1,
  'tick-plusone': 3,
  'tick-one': 5,
};
type TickType = keyof typeof TICK_W;

function drawTurnOrder(): void {
  let { t, active_player, shift_px } = combat_state;
  font.draw({
    x: 6,
    y: 6,
    text: 'Order',
    color: palette_font[COLOR_CYAN],
  });
  let x = 7 + shift_px;
  let y = 16;

  function tick(name: TickType): void {
    let w = TICK_W[name];
    autoAtlas('ui', name).draw({
      x, y, h: 11, w,
    });
    x += w;
  }

  for (let ii = 0; ii < order.length; ++ii) {
    let orderelem = order[ii];
    let team = orderelem[0];
    let who = orderelem[1];
    let elem = combat_state[team][who];
    let dt = elem.t - t;
    assert(dt >= 0);
    if (!dt) {
      if (ii) {
        tick('tick-none');
      }
    } else {
      tick('tick-one');
      --dt;
      while (dt) {
        tick('tick-plusone');
        --dt;
      }
    }
    t = elem.t;
    autoAtlas('ui', team === 'enemies' ? 'token-enemy' :
      who === active_player ? 'token-player-active' : 'token-player'
    ).draw({
      x,
      y,
      w: 12, h: 11,
    });
    font.draw({
      x,
      y: y + 1,
      w: 12,
      align: ALIGN.HCENTER,
      text: `${who+1}`,
      color: palette_font[team === 'enemies' ? COLOR_MAGENTA : COLOR_CYAN],
    });
    x += 12;
  }
}

function drawMessages(): void {
  let x = 5;
  let y = 142;
  let h = game_height - 142 - 5;
  let { msgs } = combat_state;
  while (msgs.length > 5) {
    msgs.shift();
  }
  markdownAuto({
    font_style: style_white_shadow,
    x,
    y,
    h,
    w: game_width - x * 2,
    text: msgs.join('\n'),
    align: ALIGN.HWRAP,
  });
}

function finishMonsterAttack(idx: number): void {
  let { enemies } = combat_state;
  let enemy = enemies[idx];
  let next = order[1];
  let next_dt = combat_state[next[0]][next[1]].t - enemy.t;
  enemy.t += 10;
  combat_state.counter = COMBAT_TICK_TIME;
  combat_state.shift_px = 12;
  if (next_dt === 0) {
    combat_state.shift_px += TICK_W['tick-none'];
  } else if (next_dt === 1) {
    combat_state.shift_px += TICK_W['tick-one'];
  } else {
    combat_state.shift_px += TICK_W['tick-plusone'];
  }
}

function startMonsterAttack(idx: number): void {
  let { enemies, chars } = combat_state;
  let enemy = enemies[idx];
  enemy.attacking = true;
  let target_idx;
  do {
    target_idx = randInt(chars.length);
  } while (!chars[target_idx].char);
  let target_info = chars[target_idx];
  assert(target_info.char);
  let target = target_info.char;
  let damage = 1 + randInt(3);

  combat_state.msgs.push(`${enemy.name} (${idx+1}) hits ${target.name} (${target_idx + 1}) for ${damage}`);

  anim = animationSequencerCreate();
  let t = 300;
  t = anim.add(t, 0, () => {
    target.hp = max(0, target.hp - damage);
  });
  for (let ii = 0; ii < 3; ++ii) {
    t = anim.add(t, 200, () => {
      target_info.defending = true;
    });
    t = anim.add(t, 50, () => {
      target_info.defending = false;
    });
  }
  t = anim.add(t, 0, () => {
    if (!target.hp) {
      combat_state.msgs.push(`${target.name} (${target_idx + 1}) DIES!`);
    }
  });
  anim.add(t, 0, () => {
    enemy.attacking = false;
    finishMonsterAttack(idx);
  });
}

function stateCombat(dt: number): void {
  doRepalette();
  musicSet('combat');


  if (anim) {
    if (!anim.update(dt)) {
      anim = null;
    } else {
      // ? eatAllInput();
    }
  }

  orderEnts();

  if (combat_state.counter) {
    combat_state.counter -= dt;
    if (combat_state.counter <= 0) {
      combat_state.counter += COMBAT_TICK_TIME;
      if (combat_state.shift_px) {
        combat_state.shift_px--;
      } else {
        let team_first = order[0][0];
        let order_first = combat_state[team_first][order[0][1]];
        let first_dt = order_first.t - combat_state.t;
        if (first_dt) {
          combat_state.t++;
          if (first_dt > 1) {
            combat_state.shift_px += TICK_W['tick-plusone'] - 1;
          } else {
            combat_state.shift_px += TICK_W['tick-one'] - 1;
          }
        } else if (team_first === 'chars') {
          // it's a player's turn, just wait
          combat_state.counter = 0;
        } else {
          // it's monster's turn, do something!
          combat_state.counter = 0;
          startMonsterAttack(order[0][1]);
        }
      }
    }
  }

  if (keyDownEdge(KEYS.G)) {
    repaletteToggle();
  }

  autoAtlas('ui', 'combatframe').draw({
    x: 0, y: 0, w: 320, h: 200,
  });


  drawTurnOrder();
  drawPartyList();
  drawEnemyList();
  drawMessages();
}

export function combatStart(foe: string): void {
  let { data } = myEnt();
  let { party } = data;

  let enemies: EnemyStats[] = [];
  let chars: CharState[] = [];
  let tiebreaks: number[] = [];
  for (let ii = 0; ii < 3; ++ii) {
    enemies.push({
      name: 'Mineggtaur',
      elem: 0,
      hp: 10,
      hp_max: 10,
      t: 4 + ii, // randInt(10),
      tiebreak: -1,
      attacking: false,
    });
    tiebreaks.push(tiebreaks.length);
  }
  for (let ii = 0; ii < party.length; ++ii) {
    let char = party[ii];
    chars.push({
      char,
      t: 5 + ii, // randInt(10),
      tiebreak: -1,
      defending: false,
    });
    tiebreaks.push(tiebreaks.length);
  }
  // chars[0].t = 0;
  shuffleArray({
    range: randInt,
  }, tiebreaks);
  for (let ii = 0; ii < enemies.length; ++ii) {
    enemies[ii].tiebreak = tiebreaks.pop()!;
  }
  for (let ii = 0; ii < chars.length; ++ii) {
    chars[ii].tiebreak = tiebreaks.pop()!;
  }
  combat_state = {
    enemies,
    active_player: -1,
    chars,
    t: 0,
    shift_px: 0,
    counter: COMBAT_TICK_TIME,
    msgs: [],
  };
  anim = null;
  setState(stateCombat);
}

export function combatStartup(): void {
  font = uiGetFont();
}
