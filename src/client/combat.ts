import assert from 'assert';
import { actionEdge } from 'glov/client/actions';
import { AnimationSequencer, animationSequencerCreate } from 'glov/client/animation';
import { autoResetSkippedFrames } from 'glov/client/auto_reset';
import { autoAtlas } from 'glov/client/autoatlas';
import { blend } from 'glov/client/blend';
import { setState } from 'glov/client/engine';
import { ALIGN, Font, FontStyle } from 'glov/client/font';
import { keyDownEdge, KEYS } from 'glov/client/input';
import { markdownAuto } from 'glov/client/markdown';
import { musicSet } from 'glov/client/music';
import { spot, SPOT_DEFAULT_BUTTON, spotFocusSteal, SpotParam } from 'glov/client/spot';
import { spriteClipPop, spriteClipPush } from 'glov/client/sprites';
import { buttonText, drawBox, drawRect, uiGetFont } from 'glov/client/ui';
import { shuffleArray } from 'glov/common/rand_alea';
import { myEnt } from './client_entities';
import { CharData } from './entity_game_client';
import { FONT_HEIGHT, game_height, game_width } from './globals';
import { doRepalette, repaletteToggle } from './main';
import { palette, palette_font } from './palette';
import { drawHealthBar, minibar, playSound, randInt, returnToPlay } from './play';
import {
  COLOR_BLACK,
  COLOR_CYAN,
  COLOR_MAGENTA,
  COLOR_WHITE,
  style_black,
  style_black_on_cyan,
  style_buttontext,
  style_cyan,
  style_cyan_on_black,
  style_dead,
  style_escaped,
  style_white,
  style_white_shadow,
} from './styles';
import { deadOpen } from './uiaction_dead';

const { floor, max } = Math;

type EnemyStats = {
  name: string;
  hp: number;
  hp_max: number;
  elem: number;
  t: number;
  tiebreak: number;
  attacking: boolean;
  defending: boolean;
};

type CharState = {
  char: CharData | null;
  t: number;
  tiebreak: number;
  defending: boolean;
  running: boolean;
};

const FLOATER_H = 15;
type CombatFloater = {
  x: number;
  y: number;
  t: number;
  text: string;
};
type CombatState = {
  active_player: number;
  enemies: EnemyStats[];
  chars: CharState[];
  t: number;
  shift_px: number;
  counter: number;
  msgs: string[];
  choosing_target: boolean;
  choosing_target_time?: number;
  chose_target: number;
  time_estimate: null | number;
  floater: null | CombatFloater;
  last_floater: null | CombatFloater;
};

let anim: AnimationSequencer | null;

const COMBAT_TICK_TIME = 15;

let font: Font;
let combat_state: CombatState;

let choice_list = {
  x: 0,
  y: 0,
  w: 0,
  num_choices: 0,
  idx: 0,
  iter: 0,
  did_something: false,
  row_h: 0,
  rect_h: 0,
  dx0: 0,
  bg_color: 0,
  style_selected: style_black_on_cyan,
  style_unselected: style_buttontext,
};
function choiceListInit(
  key: string,
  x: number,
  y: number,
  w: number,
  num_choices: number,
  row_h: number,
  rect_h: number,
  dx0: number,
  bg_color: number,
  style_selected: FontStyle,
  style_unselected: FontStyle,
): void {
  choice_list.x = x;
  choice_list.y = y;
  choice_list.w = w;
  choice_list.num_choices = num_choices;
  choice_list.iter = 0;
  choice_list.row_h = row_h;
  choice_list.rect_h = rect_h;
  choice_list.dx0 = dx0;
  choice_list.bg_color = bg_color;
  choice_list.style_selected = style_selected;
  choice_list.style_unselected = style_unselected;
  choice_list.did_something = false;
  if (autoResetSkippedFrames(`choicelist-${key}`)) {
    choice_list.idx = 0;
    spotFocusSteal({ key: `action${choice_list.idx}` } as SpotParam);
  }
  if (actionEdge('down')) {
    choice_list.idx = (choice_list.idx + 1) % num_choices;
    spotFocusSteal({ key: `action${choice_list.idx}` } as SpotParam);
    playSound('rollover');
  }
  if (actionEdge('up')) {
    choice_list.idx = (choice_list.idx - 1 + num_choices) % num_choices;
    spotFocusSteal({ key: `action${choice_list.idx}` } as SpotParam);
    playSound('rollover');
  }
}

function choiceListSkip(): void {
  choice_list.y += choice_list.row_h;
}
function choiceListChoice(text: string, hotkey: number, choice_time?: number): boolean {
  let spot_ret = spot({
    key: `action${choice_list.iter}`,
    def: SPOT_DEFAULT_BUTTON,
    hotkey,
    x: choice_list.x,
    y: choice_list.y,
    w: choice_list.w,
    h: 11,
  });
  if (spot_ret.focused) {
    choice_list.idx = choice_list.iter;
  }
  let selected = choice_list.idx === choice_list.iter;
  if (selected) {
    combat_state.time_estimate = typeof choice_time === 'number' ? choice_time : null;
    drawRect(choice_list.x, choice_list.y - 1,
      choice_list.x + choice_list.w,
      choice_list.y - 1 + choice_list.rect_h, Z.UI - 1, palette[choice_list.bg_color]);
    text = text.replace('hotkey', 'hotkeyw').replace('clock-cyan', 'clock-black');
  }
  markdownAuto({
    font_style: selected ? choice_list.style_selected : choice_list.style_unselected,
    x: choice_list.x + choice_list.dx0,
    y: choice_list.y,
    text,
  });

  choice_list.iter++;
  choice_list.y += choice_list.row_h;
  if (selected && actionEdge('accept')) {
    spot_ret.ret = 1;
    playSound('button_click');
  }
  if (spot_ret.ret && !choice_list.did_something) {
    choice_list.did_something = true;
    return true;
  }
  return false;
}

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
      let ran = !char_info.char;
      if (defending && combat_state.floater && !combat_state.floater.x) {
        combat_state.floater.x = cx[4] + cw[4] / 2;
        combat_state.floater.y = y;
      }
      if (hp && !ran) {
        autoAtlas('ui', active ? 'token-player-active' : 'token-player').draw({
          x: cx[0],
          y: y - 1,
          w: 12, h: 11,
        });
      }
      font.draw({
        text: name,
        style: ran ? style_escaped : active ? style_black : hp ? style_white : style_dead,
        x: cx[2],
        y,
      });
      if (active) {
        drawRect(x0-1, y - 1, x1, y + 10, Z.UI - 1, palette[COLOR_WHITE]);
      } else if (defending) {
        drawRect(x0-1, y - 1, x1, y + 10, Z.UI - 1, palette[COLOR_MAGENTA]);
      }
      hp = floor(blend(`php${ii}`, hp));
      if (ran) {
        font.draw({
          text: 'ESCAPED',
          style: style_escaped,
          x: cx[4],
          w: cw[4] + cw[5] + cw[6],
          y,
          align: ALIGN.HCENTER,
        });
      } else if (hp) {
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
  let { enemies, choosing_target } = combat_state;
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

  let living_enemies = 0;
  for (let ii = 0; ii < enemies.length; ++ii) {
    if (enemies[ii].hp) {
      ++living_enemies;
    }
  }

  font.draw({
    text: ' ENEMIES',
    x: x0, y,
    color: palette_font[COLOR_MAGENTA],
  });
  y += 12;
  if (choosing_target) {
    choiceListInit('choosetarget', x0 - 1, y, x1 - x0 - 1, living_enemies, 12, 11, 14, COLOR_MAGENTA,
      style_cyan_on_black, style_white_shadow);
  }
  for (let ii = 0; ii < enemies.length; ++ii) {
    let enemy = enemies[ii];
    let { name, hp, hp_max, attacking, defending } = enemy;
    if (attacking || defending) {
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
    if (choosing_target && hp) {
      if (choiceListChoice(name, KEYS['1'] + ii, combat_state.choosing_target_time)) {
        combat_state.chose_target = ii;
        combat_state.floater = {
          t: 0,
          x: cx[4] + cw[4]/2,
          y,
          text: '',
        };
      }
    } else {
      if (choosing_target) {
        choiceListSkip();
      }
      font.draw({
        text: name,
        style: hp ? style_white_shadow : style_dead,
        x: cx[2],
        y,
      });
    }
    if (hp) {
      drawHealthBar(cx[4], y, Z.UI, cw[4], 9, floor(blend(`enemyhp${ii}`, hp)), hp_max, false);
    }
    y += 12;
  }
}

type OrderPair = ['enemies' | 'chars', number, number];
function cmpOrder(a: OrderPair, b: OrderPair): number {
  let elema = combat_state[a[0]][a[1]];
  let elemb = combat_state[b[0]][b[1]];
  let dt = a[2] - b[2];
  if (dt) {
    return dt;
  }
  return elema.tiebreak - elemb.tiebreak;
}

let order_t0 = 0;
let order: OrderPair[];
function orderEnts(): 'won' | 'lost' | 'escaped' | null {
  let { enemies, chars, t } = combat_state;
  order_t0 = t;
  order = [];
  let living_enemies = false;
  for (let ii = 0; ii < enemies.length; ++ii) {
    let enemy = enemies[ii];
    if (enemy.hp) {
      living_enemies = true;
      order.push(['enemies', ii, enemy.t - t]);
    }
  }
  let active_players = false;
  for (let ii = 0; ii < chars.length; ++ii) {
    let info = chars[ii];
    if (info.char && info.char.hp) {
      active_players = true;
      order.push(['chars', ii, info.t - t]);
    }
  }
  let { party } = myEnt().data;
  let living_players = false;
  for (let ii = 0; ii < party.length; ++ii) {
    let char = party[ii];
    if (char && char.hp) {
      living_players = true;
    }
  }
  order.sort(cmpOrder);
  if (order[0][0] === 'chars' && chars[order[0][1]].t === t) {
    combat_state.active_player = order[0][1];
  } else {
    combat_state.active_player = -1;
  }
  return !living_enemies ? 'won' : !active_players ? living_players ? 'escaped' : 'lost' : null;
}

const TICK_W = {
  'tick-none': 1,
  'tick-plusone': 3,
  'tick-one': 5,
};
type TickType = keyof typeof TICK_W;

function drawTurnOrder(): void {
  let { t, active_player, shift_px, time_estimate } = combat_state;
  markdownAuto({
    x: 6,
    y: 6,
    text: '[img=clock-cyan]\x02Order',
    font_style: style_cyan,
  });
  let x = 7 + shift_px;
  let y = 16;

  let eff_order = order;
  let ghost: OrderPair | undefined;
  if (active_player !== -1 && time_estimate !== null) {
    eff_order = order.slice(0);
    let new_char = combat_state.chars[active_player];
    let new_t = new_char.t + time_estimate;
    ghost = ['chars', active_player, new_t - t];
    let done = false;
    for (let ii = 0; ii < eff_order.length; ++ii) {
      if (cmpOrder(ghost, eff_order[ii]) < 0) {
        eff_order.splice(ii, 0, ghost);
        done = true;
        break;
      }
    }
    if (!done) {
      eff_order.push(ghost);
    }
  }

  spriteClipPush(Z.UI, 7, y, 152, 14);

  function tick(name: TickType): void {
    let w = TICK_W[name];
    autoAtlas('ui', name).draw({
      x, y, h: 11, w,
    });
    x += w;
  }

  let selected_enemy = -1;
  if (combat_state.choosing_target) {
    selected_enemy = choice_list.idx;
  }

  for (let ii = 0; ii < eff_order.length; ++ii) {
    let orderelem = eff_order[ii];
    let team = orderelem[0];
    let who = orderelem[1];
    let elem_t = order_t0 + orderelem[2];
    let dt = elem_t - t;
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
    t = elem_t;
    autoAtlas('ui', team === 'enemies' ? who === selected_enemy ? 'token-enemy-selected' : 'token-enemy' :
      who === active_player ? 'token-player-active' : 'token-player'
    ).draw({
      x,
      y,
      z: Z.UI,
      w: 12, h: 11,
    });
    font.draw({
      x,
      y: y + 1,
      w: 12,
      z: Z.UI + 1,
      align: ALIGN.HCENTER,
      text: `${who+1}`,
      color: palette_font[team === 'enemies' ? who === selected_enemy ? COLOR_BLACK : COLOR_MAGENTA : COLOR_CYAN],
    });
    if (orderelem === ghost) {
      autoAtlas('ui', 'token-dither').draw({
        x, y, w: 12, h: 11,
        z: Z.UI + 2,
      });
    }
    x += 12;
  }

  spriteClipPop();
}

function drawMessages(): void {
  let x = 5;
  let y = 141;
  let w = game_width - x * 2;
  let h = game_height - 141 - 3;
  let { msgs } = combat_state;
  while (msgs.length > 5) {
    msgs.shift();
  }
  spriteClipPush(Z.UI, x, y, w, h);
  markdownAuto({
    font_style: style_white_shadow,
    x,
    y,
    h,
    w,
    text: msgs.join('\n'),
    align: ALIGN.HWRAP | ALIGN.VBOTTOM,
  });
  spriteClipPop();
}

function finishTurn(turn_time: number): void {
  let which = order[0];
  let ent = combat_state[which[0]][which[1]];
  let next = order[1];
  let next_dt = combat_state[next[0]][next[1]].t - ent.t;
  ent.t += turn_time;
  combat_state.counter = COMBAT_TICK_TIME;
  combat_state.shift_px += 11;
  if (next_dt === 0) {
    combat_state.shift_px += TICK_W['tick-none'];
  }
  combat_state.last_floater = combat_state.floater;
  combat_state.floater = null;
}

function startMonsterAttack(idx: number): void {
  let { enemies, chars } = combat_state;
  let enemy = enemies[idx];
  enemy.attacking = true;
  let target_idx;
  do {
    target_idx = randInt(chars.length);
  } while (!chars[target_idx].char || !chars[target_idx].char!.hp);
  let target_info = chars[target_idx];
  assert(target_info.char);
  let target = target_info.char;
  let damage = 1 + randInt(3);

  combat_state.msgs.push(`${enemy.name} (${idx+1}) hits ${target.name} (${target_idx + 1}) for ${damage}`);

  combat_state.floater = {
    t: 0,
    x: 0, y: 0,
    text: `-${damage}`,
  };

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
    finishTurn(10);
  });
}

function startPlayerAttack(target_idx: number, attack_time: number): void {
  let { active_player, enemies, chars } = combat_state;
  let player_info = chars[active_player];
  assert(player_info && player_info.char);
  let player = player_info.char;

  combat_state.time_estimate = attack_time;

  let target = enemies[target_idx];
  let damage = 1 + randInt(3);

  combat_state.floater!.text = `-${damage}`;

  combat_state.msgs.push(`${player.name} (${active_player + 1}) hits` +
    ` ${target.name} (${target_idx+1}) for ${damage}`);

  anim = animationSequencerCreate();
  let t = 0;
  t = anim.add(t, 0, () => {
    target.hp = max(0, target.hp - damage);
  });
  for (let ii = 0; ii < 2; ++ii) {
    t = anim.add(t, 200, () => {
      target.defending = true;
    });
    t = anim.add(t, 50, () => {
      target.defending = false;
    });
  }
  t = anim.add(t, 0, () => {
    if (!target.hp) {
      combat_state.msgs.push(`${target.name} (${target_idx + 1}) DIES!`);
    }
  });
  anim.add(t, 0, () => {
    finishTurn(attack_time);
  });
}

function playerChoice(): void {
  let { active_player, chars, choosing_target, chose_target } = combat_state;
  let x = 165;
  let y = 92;
  let w = game_width - 4 - x;
  if (choosing_target) {
    // elsewhere
  } else {
    choiceListInit('playerchoice', x, y, w, 3, 11, 12, 1, COLOR_WHITE,
      style_black_on_cyan, style_buttontext);
  }
  let char_info = chars[active_player];
  let { char } = char_info;
  assert(char);

  if (char_info.running) {
    chars[active_player].char = null;
    finishTurn(0);
    orderEnts();
    return;
  }

  let attack_time = 5;

  if (choosing_target) {
    if (chose_target !== -1) {
      combat_state.choosing_target = false;
      startPlayerAttack(combat_state.chose_target, attack_time);
    } else {
      // generally handled by enemy list
      y += 9;
      font.draw({
        x, y,
        w,
        align: ALIGN.HCENTER,
        color: palette_font[COLOR_CYAN],
        text: 'PICK TARGET',
      });
      y += 11;
      if (buttonText({
        x, y, w,
        text: '[c=hotkey]Esc[/c] CANCEL',
        hotaction: 'cancel',
        pad_focusable: false,
        markdown: true,
      })) {
        combat_state.time_estimate = combat_state.choosing_target_time || null; // keep it so as not to flicker
        combat_state.choosing_target = false;
      }
    }
  } else {
    if (choiceListChoice(`[c=hotkey]A[/c]TTACK (${attack_time}[img=clock-cyan])`, KEYS.A, attack_time)) {
      combat_state.choosing_target = true;
      combat_state.choosing_target_time = attack_time;
      combat_state.chose_target = -1;
    }
    choiceListChoice('S[c=hotkey]K[/c]ILL', KEYS.K);
    const RUN_TIME = 10;
    if (choiceListChoice(`[c=hotkey]R[/c]UN (${RUN_TIME}[img=clock-cyan])`, KEYS.R, RUN_TIME)) {
      combat_state.time_estimate = null;
      char_info.running = true;
      finishTurn(RUN_TIME);
      orderEnts();
    }
    // choice('[c=hotkey]O[/c]THER', KEYS.O);
  }
}

function stateCombat(dt: number): void {
  doRepalette();
  musicSet('combat');

  if (anim) {
    if (!anim.update(dt)) {
      anim = null;
      combat_state.counter = COMBAT_TICK_TIME;
    } else {
      // ? eatAllInput();
    }
  }

  if (!anim) {
    combat_state.time_estimate = null;
  }

  let resolution = orderEnts();

  if (combat_state.counter && !resolution) {
    combat_state.counter -= dt;
    if (combat_state.counter <= 0) {
      combat_state.counter = max(1, combat_state.counter + COMBAT_TICK_TIME);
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

  if (combat_state.active_player !== -1 && !anim && !resolution) {
    playerChoice();
  }

  drawPartyList();
  drawEnemyList();
  drawMessages();
  drawTurnOrder();
  const FLOAT_TIME = 1000;

  function drawFloater(floater: CombatFloater): void {
    let x = floater.x - 1;
    let y = floater.y;
    let p = floater.t / FLOAT_TIME;
    y -= floor(p * 12);
    let text_w = font.draw({
      color: palette_font[COLOR_BLACK],
      x,
      y,
      z: Z.FLOATERS,
      w: 0,
      align: ALIGN.HCENTER,
      text: floater.text,
    });
    drawBox({
      x: floor(x - text_w/2 - 2 - 2 + 0.5),
      y: y - 3,
      w: text_w + 10,
      h: FLOATER_H,
      z: Z.FLOATERS - 1,
    }, autoAtlas('ui', 'damage-floater'), 1, [1 - p * 0.5, 1 - p * 0.5, 1 - p * 0.5, 1]);
  }
  let { floater, last_floater } = combat_state;
  // floater = {
  //   x: 20, y: 20,
  //   text: '-3',
  //   t: 0,
  // };
  if (floater && floater.text && floater.x) {
    drawFloater(floater);
  }
  if (last_floater) {
    last_floater.t += dt;
    if (last_floater.t > FLOAT_TIME) {
      combat_state.last_floater = null;
    } else {
      drawFloater(last_floater);
    }
  }

  if (resolution && !anim) {
    if (resolution === 'won') {
      returnToPlay();
      // TODO: loot, etc
    } else {
      returnToPlay();
      if (resolution === 'lost') {
        deadOpen();
      }
    }
  }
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
      defending: false,
    });
    tiebreaks.push(tiebreaks.length);
  }
  for (let ii = 0; ii < party.length; ++ii) {
    let char = party[ii];
    chars.push({
      char,
      t: 3 + ii, // randInt(10),
      tiebreak: -1,
      defending: false,
      running: false,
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
    choosing_target: false,
    chose_target: -1,
    time_estimate: null,
    floater: null,
    last_floater: null,
  };
  anim = null;
  setState(stateCombat);
}

export function combatStartup(): void {
  font = uiGetFont();
}
