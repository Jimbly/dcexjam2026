import assert from 'assert';
import { actionEdge } from 'glov/client/actions';
import { AnimationSequencer, animationSequencerCreate } from 'glov/client/animation';
import { autoResetSkippedFrames } from 'glov/client/auto_reset';
import { autoAtlas } from 'glov/client/autoatlas';
import { blend } from 'glov/client/blend';
import { MODE_DEVELOPMENT } from 'glov/client/client_config';
import { setState } from 'glov/client/engine';
import { ALIGN, Font, FontStyle } from 'glov/client/font';
import { keyDownEdge, KEYS } from 'glov/client/input';
import { markdownAuto } from 'glov/client/markdown';
import {
  spot,
  SPOT_DEFAULT_BUTTON,
  spotFocusSteal,
  SpotParam,
} from 'glov/client/spot';
import { spriteClipPop, spriteClipPush } from 'glov/client/sprites';
import {
  buttonText,
  drawBox,
  drawRect,
  uiGetFont
} from 'glov/client/ui';
import { shuffleArray } from 'glov/common/rand_alea';
import { TSMap } from 'glov/common/types';
import { clone, nop } from 'glov/common/util';
import { JSVec2 } from 'glov/common/vmath';
import { myEnt } from './client_entities';
import { dialogPush } from './dialog_system';
import { FONT_HEIGHT, game_height, game_width } from './globals';
import { doRepalette, queueTransitionDither, repaletteToggle } from './main';
import {
  battleStatsFromCharacter,
  damageRaw,
  elemBonus,
  ELEMENT_NAMES,
  ELEMENT_NAMES_SHORT,
  Skill,
  skillApply,
  skillFrom,
  skillGetBasic,
  skillGetTargets,
  skillsGet,
  Team,
} from './mechanics';
import { msgClear, msgPush as msgPushOrig, msgRender } from './message_log';
const msgPush = msgPushOrig.bind(null, 'combat');
import { getEncounterForIDs, getEncounterForLevel, MONSTERS } from './monsters';
import { MusicKey, musicManager } from './musicmanager';
import { palette, palette_font } from './palette';
import {
  awardLoot,
  drawHealthBar,
  minibar,
  playSound,
  randInt,
  returnToPlay,
} from './play';
import {
  COLOR_BLACK,
  COLOR_CYAN,
  COLOR_MAGENTA,
  COLOR_WHITE,
  style_black,
  style_black_on_cyan,
  style_buttontext,
  style_choice_disabled,
  style_cyan,
  style_cyan_on_black,
  style_dead,
  style_escaped,
  style_magenta,
  style_white,
  style_white_shadow,
} from './styles';
import { fmthotkey } from './textutil';
import { deadOpen } from './uiaction_dead';

const { floor, max, min, round } = Math;

export type BaseBattleStats = {
  name: string;
  level: number;
  hp: number; // (max)
  sp: number; // (max)
  atk: number;
  def: number;
  spd: number;
  elem: number;
};

export type EntCombatStats = BaseBattleStats & {
  hp_max: number;
  sp: number;
  sp_max: number;
  t: number;
  tiebreak: number;
  attacking: boolean;
  defending: boolean;
  running: boolean;
  monid?: string;
};

const FLOATER_H = 15;
const FLOATER_TIME = 500; // fades past that
const FLOATER_FADE_TIME = 1000;
type CombatFloater = {
  x: number;
  y: number;
  t: number;
  text: string;
};
export type CombatMechanicsState = {
  enemies: EntCombatStats[];
  chars: (EntCombatStats | null)[];
  t: number;
};
type CombatState = CombatMechanicsState & {
  active_player: number;
  shift_px: number;
  counter: number;
  alert?: string;
  alert_counter?: number;
  choosing_target: boolean;
  choosing_target_team: Team;
  choosing_target_skill?: Skill;
  choosing_target_reset_index: number;
  chose_target: number;
  time_estimate: null | number;
  floaters: CombatFloater[];
  skill_preview: null | Skill;
  skill_preview_target: number;
  very_first_tick: boolean;
  finish_cb: (ran: boolean) => void;
  music_track: MusicKey;
};

let anim: AnimationSequencer | null;

const COMBAT_TICK_TIME = 15;

let font: Font;
let combat_state: CombatState;

let choice_list = {
  x: 0,
  y: 0,
  z: 0,
  w: 0,
  num_choices: 0,
  idx: 0,
  idx_including_skipped: 0,
  iter: 0,
  iter_including_skipped: 0,
  did_something: false,
  row_h: 0,
  rect_h: 0,
  dx0: 0,
  bg_color: 0,
  was_selected: false,
  style_selected: style_black_on_cyan,
  style_unselected: style_buttontext,
  skip_next_reset: false,
};
export function choiceListInit(
  key: string,
  x: number,
  y: number,
  z: number,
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
  choice_list.z = z;
  choice_list.w = w;
  choice_list.num_choices = num_choices;
  choice_list.iter = 0;
  choice_list.iter_including_skipped = 0;
  choice_list.row_h = row_h;
  choice_list.rect_h = rect_h;
  choice_list.dx0 = dx0;
  choice_list.bg_color = bg_color;
  choice_list.style_selected = style_selected;
  choice_list.style_unselected = style_unselected;
  choice_list.was_selected = false;
  choice_list.did_something = false;
  if (autoResetSkippedFrames(`choicelist-${key}`)) {
    if (choice_list.skip_next_reset) {
      choice_list.skip_next_reset = false;
    } else {
      choice_list.idx = 0;
      choice_list.idx_including_skipped = 0;
    }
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

function choiceListRestorePos(pos: number): void {
  choice_list.idx = pos >> 16;
  choice_list.idx_including_skipped = pos & 0xFFFF;
  choice_list.skip_next_reset = true;
}

function choiceListSavePos(): number {
  return choice_list.idx << 16 | choice_list.idx_including_skipped;
}

export function choiceListSkip(): void {
  choice_list.y += choice_list.row_h;
  choice_list.iter_including_skipped++;
}
export function selectedText(text: string): string {
  return text.replace('hotkey', 'hotkeyw').replace('clock-cyan', 'clock-black');
}
export function choiceListWasSelected(): boolean {
  return choice_list.was_selected;
}
export function choiceListChoice(
  text: string,
  hotkey: number,
  choice_time?: number,
  cost?: string,
  no_sound?: boolean,
): boolean {
  let spot_ret = spot({
    key: `action${choice_list.iter}`,
    def: SPOT_DEFAULT_BUTTON,
    hotkey,
    x: choice_list.x,
    y: choice_list.y,
    w: choice_list.w,
    h: 11,
    sound_button: no_sound ? null : undefined,
  });
  if (spot_ret.focused) {
    choice_list.idx = choice_list.iter;
    choice_list.idx_including_skipped = choice_list.iter_including_skipped;
  }
  let selected = choice_list.idx === choice_list.iter;
  choice_list.was_selected = selected;
  if (selected) {
    if (combat_state) {
      combat_state.time_estimate = typeof choice_time === 'number' ? choice_time : null;
    }
    drawRect(choice_list.x, choice_list.y - 1,
      choice_list.x + choice_list.w,
      choice_list.y - 1 + choice_list.rect_h, choice_list.z - 1, palette[choice_list.bg_color]);
    text = selectedText(text);
    if (cost) {
      cost = selectedText(cost);
    }
  }
  markdownAuto({
    font_style: selected ? choice_list.style_selected : choice_list.style_unselected,
    x: choice_list.x + choice_list.dx0,
    y: choice_list.y,
    z: choice_list.z,
    text,
  });
  if (cost) {
    markdownAuto({
      font_style: selected ? choice_list.style_selected : choice_list.style_unselected,
      x: choice_list.x + choice_list.dx0,
      y: choice_list.y,
      z: choice_list.z,
      w: choice_list.w - 2,
      align: ALIGN.HRIGHT,
      text: cost,
    });
  }

  choice_list.iter++;
  choice_list.iter_including_skipped++;
  choice_list.y += choice_list.row_h;
  if (selected && actionEdge('accept')) {
    spot_ret.ret = 1;
    if (!no_sound) {
      playSound('button_click');
    }
  }
  if (spot_ret.ret && !choice_list.did_something) {
    choice_list.did_something = true;
    return true;
  }
  return false;
}
let floater_pos: TSMap<JSVec2> = {};

function isHealSkill(skill?: Skill | null): boolean {
  if (!skill) {
    return false;
  }
  return skill.effect === 'damage' && skill.value_flat! < 0;
}

function drawPartyList(): void {
  let { data } = myEnt();
  let { party } = data;
  let {
    active_player,
    chars,
    choosing_target,
    choosing_target_team,
    choosing_target_skill,
    skill_preview,
  } = combat_state;
  if (choosing_target_team !== 'chars') {
    choosing_target = false;
  }
  let x0 = 162 - 158;
  let y = 29;
  let columns: [string, number, number][] = [
    ['', 12, 1],
    ['PARTY', 76, 2],
  ];
  let is_heal =
    choosing_target && isHealSkill(choosing_target_skill) ||
    isHealSkill(skill_preview) && skill_preview!.targets_all;
  if (is_heal) {
    columns.push(['HP', 20+21+1, 5]);
    columns.push(['SP', 15, 2]);
  } else {
    columns.push(['HP', 20, 5]);
    columns.push(['SP', 15, 2]);
    columns.push(['El', 21, 1]);
  }
  let cw: number[] = [];
  for (let ii = 0; ii < columns.length; ++ii) {
    cw.push(columns[ii][1]);
    cw.push(columns[ii][2]);
  }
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
  for (let ii = 0; ii < columns.length; ++ii) {
    let cdata = columns[ii];
    if (cdata[0]) {
      font.draw({
        ...header,
        x: cx[ii*2],
        w: cw[ii*2],
        text: cdata[0],
      });
    }
  }
  y += FONT_HEIGHT;
  let max_char_idx = -1;
  for (let ii = 0; ii < chars.length; ++ii) {
    let char = chars[ii];
    if (char && char.hp) {
      max_char_idx = ii;
    }
  }
  if (choosing_target) {
    assert(max_char_idx !== -1);
    choiceListInit('choosetargetchars', x0 - 1, y, Z.UI, x1 - x0 + 1, max_char_idx + 1, 12, 11, 14, COLOR_WHITE,
      style_cyan_on_black, style_white);
  }
  for (let ii = 0; ii < party.length; ++ii) {
    let party_char = party[ii];
    let char = chars[ii];
    font.draw({
      text: `${ii+1}`,
      color: palette_font[COLOR_CYAN],
      x: cx[0],
      w: cw[0],
      y,
      align: ALIGN.HCENTER,
    });
    if (party_char && !party_char.unhatched) {
      let active = ii === active_player;
      let { name } = party_char;
      let ran = !char;
      let defending = char && char.defending;
      floater_pos[`charshp${ii}`] = [cx[4] + cw[4] / 2, y];
      if (char && char.hp) {
        autoAtlas('ui', active ? 'token-player-active' : 'token-player').draw({
          x: cx[0],
          y: y - 1,
          w: 12, h: 11,
        });
      }
      if (choosing_target && !ran && char!.hp) {
        let skill = combat_state.choosing_target_skill;
        assert(skill);
        if (choiceListChoice(name, KEYS['1'] + ii, skill.time, undefined, true)) {
          combat_state.chose_target = ii;
        }
        let selected = choiceListWasSelected();
        if (selected) {
          if (skill.effect === 'haste') {
            combat_state.skill_preview = skill;
            combat_state.skill_preview_target = ii;
          }
        }
      } else {
        if (choosing_target) {
          choiceListSkip();
        }
        font.draw({
          text: name,
          style: ran ? style_escaped : active ? style_black : char!.hp ? style_white : style_dead,
          x: cx[2],
          y,
        });
      }
      if (!choosing_target) {
        if (active) {
          drawRect(x0-2, y - 1, x1+1, y + 10, Z.UI - 1, palette[COLOR_WHITE]);
        } else if (defending) {
          drawRect(x0-2, y - 1, x1+1, y + 10, Z.UI - 1, palette[COLOR_MAGENTA]);
        }
      }
      if (ran) {
        font.draw({
          text: 'ESCAPED',
          style: style_escaped,
          x: cx[4],
          w: cw[4] + cw[5] + cw[6],
          y,
          align: ALIGN.HCENTER,
        });
      } else {
        assert(char);
        let { hp, hp_max, sp, sp_max, elem } = char;
        hp = floor(blend(`php${ii}`, hp));
        if (hp) {
          for (let jj = 2; jj < columns.length; ++jj) {
            let cdata = columns[jj];
            let v;
            let style;
            let xx = cx[jj * 2];
            let ww = cw[jj * 2];
            if (cdata[0] === 'HP') {
              if (is_heal) {
                v = `${hp}[c=cyan]/${hp_max}[/c]`;
              } else {
                v = `${hp}`;
              }
              style = hp === hp_max ? style_cyan : defending ? style_black : style_magenta;
              minibar(xx, y + 9, ww, hp, hp_max);
            } else if (cdata[0] === 'SP') {
              v = `${sp}`;
              style = sp === sp_max ? style_cyan : defending ? style_black : style_magenta;
              minibar(xx, y + 9, ww, sp, sp_max);
            } else if (cdata[0] === 'El') {
              xx += 2;
              v = ELEMENT_NAMES_SHORT[elem];
            } else {
              v = '?';
              style = style_white;
            }
            markdownAuto({
              text: v,
              font_style: style,
              x: xx,
              w: ww,
              y,
              align: ALIGN.HCENTER,
            });
          }
        } else {
          font.draw({
            text: party_char.char_type === 'hero' ? 'DOWN' : 'DEAD',
            style: style_dead,
            x: cx[4],
            w: cw[4] + cw[5] + cw[6],
            y,
            align: ALIGN.HCENTER,
          });
        }
      }
    } else {
      if (choosing_target) {
        choiceListSkip();
      }
      font.draw({
        text: party_char?.unhatched ? 'Unhatched Egg' : '<EMPTY SLOT>',
        color: palette_font[party_char?.unhatched ? COLOR_CYAN : COLOR_MAGENTA],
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
  let { enemies, choosing_target, choosing_target_team } = combat_state;
  if (choosing_target_team !== 'enemies') {
    choosing_target = false;
  }
  let x0 = 5 + 158;
  let y = 30;

  let cw = [
    12, 1,
    82+11, 2,
    35-10, 2,
    19,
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
    choiceListInit('choosetarget', x0 - 1, y, Z.UI, x1 - x0, living_enemies, 12, 11, 14, COLOR_MAGENTA,
      style_cyan_on_black, style_white_shadow);
  }
  for (let ii = 0; ii < enemies.length; ++ii) {
    let enemy = enemies[ii];
    let { name, hp, hp_max, attacking, defending, elem, level } = enemy;
    if (attacking || defending) {
      drawRect(x0 - 1, y - 1, x1, y + 11, Z.UI - 1, palette[COLOR_MAGENTA]);
    }
    if (level > 1) {
      name = `${name} L${level}`;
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
    floater_pos[`enemieshp${ii}`] = [cx[4] + cw[4]/2, y];
    if (choosing_target && hp) {
      if (choiceListChoice(name, KEYS['1'] + ii, combat_state.choosing_target_skill!.time, undefined, true)) {
        combat_state.chose_target = ii;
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
      markdownAuto({
        text: ELEMENT_NAMES_SHORT[elem],
        x: cx[6],
        w: cw[6],
        y,
        align: ALIGN.HCENTER,
      });
    }
    y += 12;
  }
}

type OrderTriplet = [Team, number, number]; // team, index, time from order_t0
function cmpOrder(a: OrderTriplet | OrderQuadruplet, b: OrderTriplet | OrderQuadruplet): number {
  let elema = combat_state[a[0]][a[1]];
  assert(elema);
  let elemb = combat_state[b[0]][b[1]];
  assert(elemb);
  let dt = a[2] - b[2];
  if (dt) {
    return dt;
  }
  return elema.tiebreak - elemb.tiebreak;
}

let order_t0 = 0;
let order: OrderTriplet[];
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
  let { party } = myEnt().data;
  let escaped_players = false;
  let active_players = false;
  for (let ii = 0; ii < party.length; ++ii) {
    let char = party[ii];
    if (char) {
      let info = chars[ii];
      if (info) {
        if (info.hp) {
          active_players = true;
          order.push(['chars', ii, info.t - t]);
        } else {
          // dead
        }
      } else if (!char.unhatched) {
        // ran
        escaped_players = true;
      }
    }
  }
  order.sort(cmpOrder);
  if (order[0][0] === 'chars' && chars[order[0][1]]!.t === t) {
    combat_state.active_player = order[0][1];
  } else {
    combat_state.active_player = -1;
  }
  // re-assign tiebreaks to keep current order
  let tiebreak = 0;
  for (let ii = 0; ii < order.length; ++ii) {
    let elem = order[ii];
    combat_state[elem[0]][elem[1]]!.tiebreak = tiebreak++;
  }
  return !living_enemies ? 'won' : !active_players ? escaped_players ? 'escaped' : 'lost' : null;
}

const TICK_W = {
  'tick-none': 2,
  'tick-plusone': 3,
  'tick-one': 5,
};
type TickType = keyof typeof TICK_W;

type OrderQuadruplet = [...OrderTriplet, number]; // team, index, time from order_t0, uid

function drawTurnOrder(): void {
  let { t, active_player, shift_px, time_estimate, skill_preview, skill_preview_target } = combat_state;
  markdownAuto({
    x: game_width - 60,
    y: 4,
    text: '[img=clock-cyan]\x02Order',
    font_style: style_cyan,
  });
  let x = 7 + shift_px;
  let y = 14;

  let eff_order = clone(order) as unknown as OrderQuadruplet[];
  for (let ii = 0; ii < eff_order.length; ++ii) {
    eff_order[ii].push(0);
  }

  // adjust predicted order if previewing a haste/slow
  if (skill_preview && skill_preview.effect === 'haste') {
    assert(skill_preview.value_flat);
    let char = combat_state.chars[active_player];
    assert(char);
    let targets = skillGetTargets(combat_state, char, active_player, skill_preview, skill_preview_target);
    for (let ii = 0; ii < targets.length; ++ii) {
      let target_info = targets[ii];
      for (let jj = 0; jj < eff_order.length; ++jj) {
        let elem = eff_order[jj];
        if (elem[0] === target_info[0] && elem[1] === target_info[1]) {
          elem[2] = max(0, elem[2] - skill_preview.value_flat);
        }
      }
    }
  }

  // Add predicted next turns
  let ghost: OrderQuadruplet | undefined;
  {
    let len = eff_order.length;
    for (let ii = 0; ii < len; ++ii) {
      let elem = eff_order[ii];
      let ent = combat_state[elem[0]][elem[1]];
      assert(ent);
      let dt = skillGetBasic(ent).time;
      let preview_elem: OrderQuadruplet = [elem[0], elem[1], elem[2] + dt, 1];
      eff_order.push(preview_elem);
      if (elem[0] === 'chars' && elem[1] === active_player && time_estimate !== null) {
        preview_elem[2] = elem[2] + time_estimate;
        ghost = preview_elem;
      }
    }
  }


  let first_elem = eff_order[0];
  eff_order.sort(cmpOrder);
  {
    // if a skill preview put someone ahead of the first element (due to tiebreak), revert this
    let idx = 0;
    let last = first_elem;
    while (eff_order[idx] !== first_elem) {
      let thisone = eff_order[idx];
      eff_order[idx] = last;
      last = thisone;
      idx++;
      assert(idx < 40);
    }
    eff_order[idx] = last;
  }

  spriteClipPush(Z.UI, 4, y, game_width - 8, 14);

  function tick(name: TickType): void {
    let w = TICK_W[name];
    autoAtlas('ui', name).draw({
      x, y, h: 11, w,
    });
    x += w;
  }

  let selected_enemy = -1;
  let selected_player = -1;
  if (combat_state.choosing_target) {
    if (combat_state.choosing_target_team === 'enemies') {
      selected_enemy = choice_list.idx_including_skipped;
    } else {
      selected_player = choice_list.idx_including_skipped;
    }
  }

  let do_blend = active_player !== -1 && !shift_px;

  for (let ii = 0; ii < eff_order.length; ++ii) {
    let orderelem = eff_order[ii];
    let team = orderelem[0];
    let who = orderelem[1];
    let uid = orderelem[3];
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
        assert(dt >0);
        tick('tick-plusone');
        --dt;
      }
    }
    t = elem_t;
    let effx = do_blend ? round(blend(`turnorder${team},${who},${uid}`, x)) : x;
    let z = Z.UI + 1 + (combat_state[team][who]!.tiebreak * 0.1);
    autoAtlas('ui',
      team === 'enemies' ? who === selected_enemy ? 'token-enemy-selected' : 'token-enemy' :
      who === selected_player ? 'token-player-selected' :
      who === active_player ? 'token-player-active' :
      'token-player'
    ).draw({
      x: effx,
      y,
      z,
      w: 12, h: 11,
    });
    font.draw({
      x: effx,
      y: y + 1,
      w: 12,
      z: z + 0.01,
      align: ALIGN.HCENTER,
      text: `${who+1}`,
      color: palette_font[
        team === 'enemies' ? who === selected_enemy ? COLOR_BLACK : COLOR_MAGENTA :
        who === selected_player ? COLOR_BLACK : COLOR_CYAN],
    });
    if (orderelem === ghost) {
      autoAtlas('ui', 'token-dither').draw({
        x: effx, y, w: 12, h: 11,
        z: z + 0.02,
      });
    }
    autoAtlas('ui', 'tick-behind').draw({
      x, y, h: 11,
      w: 12,
      z: Z.UI - 1,
    });
    x += 12;
  }

  spriteClipPop();
}

const MESSAGES_X = 5;
const MESSAGES_Y = 141;
const MESSAGES_W = game_width - MESSAGES_X * 2;
const MESSAGES_H = game_height - MESSAGES_Y - 3;

function drawMessages(): void {
  msgRender({
    x: MESSAGES_X,
    y: MESSAGES_Y,
    w: MESSAGES_W,
    h: MESSAGES_H,
  });
}

function finishTurn(turn_time: number): void {
  let which = order[0];
  let ent = combat_state[which[0]][which[1]];
  if (ent) {
    ent.t += turn_time;
  }
  let next = order[1];
  if (!next) {
    // combat must be over, leave it alone
    return;
  }
  let next_ent = combat_state[next[0]][next[1]];
  assert(next_ent);
  let next_dt = next_ent.t - combat_state.t;
  combat_state.counter = COMBAT_TICK_TIME;
  combat_state.shift_px += 11;
  if (next_dt === 0) {
    combat_state.shift_px += TICK_W['tick-none'];
  }
}

export function disambiguate(who: 'chars' | 'enemies', idx: number): string {
  let list = combat_state[who];
  let char = list[idx];
  assert(char);
  let name = char.name;
  for (let ii = 0; ii < list.length; ++ii) {
    if (ii !== idx && list[ii] && list[ii]!.name === name) {
      name = `${name} (${idx + 1})`;
    }
  }

  return `[c=${who}]${name}[/c]`;
}

function startMonsterAttack(idx: number): void {
  let { enemies, chars } = combat_state;
  let enemy = enemies[idx];
  enemy.attacking = true;
  let target_idx;
  let loops = 0;
  do {
    target_idx = randInt(chars.length);
    assert(++loops < 10000);
  } while (!chars[target_idx] || !chars[target_idx]!.hp);
  let target = chars[target_idx];
  assert(target);
  let bonus = elemBonus(enemy.elem, target.elem);
  playSound(bonus < 1 ? 'hurt_half' : bonus > 1 ? 'hurt_double' : 'hurt');
  let damage = damageRaw(enemy.atk, target.def, bonus);

  msgPush(`${disambiguate('enemies', idx)} hits ${disambiguate('chars', target_idx)}` +
    ` for [c=damage]${damage}[/c]` +
    (bonus !== 1 ? ` (x${bonus})` : ''));

  let fpos = floater_pos[`charshp${target_idx}`];
  assert(fpos);
  combat_state.floaters.push({
    t: 0,
    x: fpos[0], y: fpos[1],
    text: `-${damage}`,
  });

  anim = animationSequencerCreate();
  let t = 300;
  t = anim.add(t, 0, () => {
    target.hp = max(0, target.hp - damage);
  });
  for (let ii = 0; ii < 3; ++ii) {
    t = anim.add(t, 200, () => {
      target.defending = true;
    });
    t = anim.add(t, 50, () => {
      target.defending = false;
    });
  }
  t = anim.add(t, 0, () => {
    if (!target.hp) {
      msgPush(`${target.name} (${target_idx + 1}) DIES!`);
    }
  });
  anim.add(t, 0, () => {
    enemy.attacking = false;
    finishTurn(6 - enemy.spd);
  });
}

function startPlayerAction(target_idx: number, skill: Skill): void {
  let { active_player, chars } = combat_state;
  let player = chars[active_player];
  assert(player);

  combat_state.time_estimate = skill.time;

  let results = skillApply(combat_state, player, active_player, skill, target_idx);

  let maxt = 0;
  anim = animationSequencerCreate();
  results.forEach(function (result) {
    const { who, type, team, msg_start, msg_end, value } = result;
    assert(anim);
    let target_info: EntCombatStats | null = null;
    if (who !== -1) {
      if (team === 'chars') {
        target_info = combat_state.chars[who];
      } else {
        target_info = combat_state.enemies[who];
      }
    }
    if (type === 'damage') {
      assert(target_info);
      let fpos = floater_pos[`${team}hp${who}`];
      assert(fpos);
      combat_state.floaters.push({
        t: 0,
        x: fpos[0],
        y: fpos[1],
        text: value < 0 ? `${-value}` : `-${value}`,
      });
      let t = 0;
      for (let jj = 0; jj < 2; ++jj) {
        t = anim.add(t, 200, () => {
          target_info.defending = true;
        });
        t = anim.add(t, 50, () => {
          target_info.defending = false;
        });
      }
      if (msg_end) {
        t = anim.add(t, 0, () => {
          msgPush(msg_end);
        });
      }
      maxt = max(maxt, t);
    }
    if (msg_start) {
      msgPush(msg_start);
    }
  });
  maxt = max(maxt, 100);
  anim.add(maxt, 0, () => {
    finishTurn(skill.time);
  });
}

function combatAlert(msg: string): void {
  combat_state.alert = msg;
  combat_state.alert_counter = 1000;
}

function showSkillSummary(skill: Skill): void {
  let lines = [
    `[c=magenta][c=cyansh]${skill.name.toUpperCase()}[/c] - COST: [c=cyansh]${skill.sp}SP[/c]` +
    ` - [c=cyansh]${skill.time}[/c][img=clock-cyan][/c]`,
    skill.desc,
  ];
  drawRect(MESSAGES_X - 1, MESSAGES_Y, MESSAGES_X + MESSAGES_W, MESSAGES_Y + MESSAGES_H,
    Z.UI + 3, palette[COLOR_BLACK]);
  markdownAuto({
    font_style: style_white_shadow,
    x: MESSAGES_X,
    y: MESSAGES_Y,
    h: MESSAGES_H,
    w: MESSAGES_W,
    z: Z.UI + 4,
    text: lines.join('\n'),
    align: ALIGN.HWRAP,
  });

  let skillfrom = skillFrom(skill);
  if (skillfrom) {
    markdownAuto({
      font_style: style_white_shadow,
      x: MESSAGES_X,
      y: MESSAGES_Y,
      h: MESSAGES_H,
      w: MESSAGES_W,
      z: Z.UI + 4,
      text: `${ELEMENT_NAMES[skillfrom.elem]}L${skillfrom.level}`,
      align: ALIGN.HRIGHT,
    });
  }
}

function resolveCharacter(idx: number): void {
  let { party } = myEnt().data;
  let { chars } = combat_state;
  let party_char = party[idx];
  let combat_char = chars[idx];
  if (party_char && combat_char) {
    party_char.hp = combat_char.hp;
    party_char.sp = combat_char.sp;
    if (party_char.char_type === 'hero' && !party_char.hp) {
      party_char.hp = 1;
    }
  }
}

function resolveCombat(): void {
  let { party } = myEnt().data;
  for (let ii = 0; ii < party.length; ++ii) {
    resolveCharacter(ii);
  }
  combat_state = null!;
}

let last_scroll = 0;
function playerChoice(): void {
  let { active_player, chars, choosing_target, chose_target, choosing_target_skill } = combat_state;
  let x = 162 - 158;
  let y = 92;
  let w = game_width - 4 - 162;
  let char = chars[active_player];
  assert(char);
  let { party } = myEnt().data;
  let party_char = party[active_player];
  assert(party_char);

  if (char.running) {
    playSound('run');
    msgPush(`${char.name} escaped.`);
    resolveCharacter(active_player);
    chars[active_player] = null;
    finishTurn(0);
    orderEnts();
    return;
  }

  if (choosing_target) {
    assert(choosing_target_skill);
    if (chose_target !== -1) {
      let targets = skillGetTargets(combat_state, char, active_player, choosing_target_skill, chose_target);
      if (targets.length) {
        combat_state.choosing_target = false;
        startPlayerAction(combat_state.chose_target, choosing_target_skill);
      } else {
        playSound('invalid');
        combat_state.chose_target = -1;
        combatAlert('INVALID TARGET');
      }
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
        text: fmthotkey({ key: 'MENU_CANCEL', action: 'cancel' }),
        hotaction: 'cancel',
        pad_focusable: false,
        markdown: true,
      })) {
        combat_state.time_estimate = choosing_target_skill.time || null; // keep it so as not to flicker
        combat_state.choosing_target = false;
        choiceListRestorePos(combat_state.choosing_target_reset_index);
      }

      if (choosing_target_skill.desc) {
        showSkillSummary(choosing_target_skill);
      }
    }
  } else {
    combat_state.skill_preview = null;
    let skills = skillsGet(party_char);
    spriteClipPush(Z.UI, x - 2, y - 3, w + 4, 11 * 4 + 5);
    let num_items = 2 + skills.length;
    choiceListInit(`playerchoice-${active_player}`, x, y, Z.UI, w, num_items, 11, 12, 1, COLOR_WHITE,
      style_black_on_cyan, style_buttontext);

    let can_scroll_up = false;
    let can_scroll_down = false;
    if (num_items > 4) {
      // need to scroll
      if (autoResetSkippedFrames('choicelistscroll')) {
        last_scroll = 0;
      }
      if (last_scroll < min(choice_list.idx - 2, skills.length - 2)) {
        last_scroll = min(choice_list.idx - 2, skills.length - 2);
      }
      if (last_scroll > max(choice_list.idx - 1, 0)) {
        last_scroll = max(choice_list.idx - 1, 0);
      }
      can_scroll_up = last_scroll > 0;
      can_scroll_down = last_scroll < skills.length - 2;

      choice_list.y -= round(blend('choicescroll', last_scroll * 11));
    }

    let skill_basic = skillGetBasic(char);
    if (choiceListChoice(`[c=hotkey]A[/c]TTACK (${ELEMENT_NAMES[char.elem]})`,
      KEYS.A, skill_basic.time, `${skill_basic.time}[img=clock-cyan]`)
    ) {
      combat_state.choosing_target = true;
      combat_state.choosing_target_team = 'enemies';
      combat_state.choosing_target_skill = skill_basic;
      combat_state.choosing_target_reset_index = 0;
      combat_state.chose_target = -1;
    }

    const RUN_TIME = 10;
    if (choiceListChoice('[c=hotkey]R[/c]UN', KEYS.R, RUN_TIME, `${RUN_TIME}[img=clock-cyan]`)) {
      combat_state.time_estimate = null;
      char.running = true;
      finishTurn(RUN_TIME);
      orderEnts();
    }

    if (!skills.length) {
      font.draw({
        text: 'NO SKILLS',
        style: style_choice_disabled,
        x,
        y: choice_list.y,
      });
    }
    let skill_to_show: Skill | null = null;
    for (let ii = 0; ii < skills.length; ++ii) {
      let skill = skills[ii];
      let cost = `[c=hotkey]${skill.sp}[/c]SP ${skill.time}[img=clock-cyan]`;
      if (choiceListChoice(`${ii < 9 ? `[c=hotkey]${ii+1}[/c]) ` : ''}` +
        `${skill.name.toUpperCase()}`, KEYS['1'] + ii, skill.time, cost, true)) {
        if (skill.sp > char.sp) {
          playSound('invalid');
          combatAlert('NOT ENOUGH SP');
        } else {
          if (skill.targets_all || skill.targets === 'self') {
            let targets = skillGetTargets(combat_state, char, active_player, skill, -1);
            if (targets.length) {
              startPlayerAction(-1, skill);
            } else {
              playSound('invalid');
              combatAlert('NO VALID TARGETS');
            }
          } else {
            playSound('button_click');
            combat_state.choosing_target = true;
            combat_state.choosing_target_team = skill.targets;
            combat_state.choosing_target_skill = skill;
            combat_state.choosing_target_reset_index = choiceListSavePos();
            combat_state.chose_target = -1;
          }
        }
      }
      let selected = choiceListWasSelected();
      if (selected) {
        skill_to_show = skill;
      }
    }
    spriteClipPop();
    if (skill_to_show) {
      showSkillSummary(skill_to_show);
      if (skill_to_show.targets_all && (skill_to_show.effect === 'haste' || isHealSkill(skill_to_show))) {
        combat_state.skill_preview = skill_to_show;
        combat_state.skill_preview_target = -1;
      }
    }
    if (can_scroll_up) {
      autoAtlas('ui', 'scroll-up').draw({
        x: x + floor((w - 9) / 2),
        y: y - 3,
        z: Z.UI + 3,
        w: 9, h: 4,
      });
    }
    if (can_scroll_down) {
      autoAtlas('ui', 'scroll-down').draw({
        x: x + floor((w - 9) / 2),
        y: y + 11 * 4 - 2,
        z: Z.UI + 3,
        w: 9, h: 4,
      });
    }
  }
}

function drawFloaters(dt: number): void {
  let { floaters } = combat_state;
  const DZ = 0.1;
  let z = Z.FLOATERS + DZ * floaters.length;
  function drawFloater(floater: CombatFloater): void {
    let x = floater.x - 1;
    let y = floater.y - 5;
    let p = max(0, (floater.t - FLOATER_TIME) / FLOATER_FADE_TIME);
    y -= floor(p * 12);
    let is_good = !floater.text.startsWith('-');
    let text_w = font.draw({
      color: palette_font[COLOR_BLACK],
      x,
      y,
      z: z + 0.01,
      w: 0,
      align: ALIGN.HCENTER,
      text: floater.text,
    });
    drawBox({
      x: floor(x - text_w/2 - (is_good ? 5 : 4) + 0.5),
      y: y - 3,
      w: text_w + 10,
      h: FLOATER_H,
      z,
    }, autoAtlas('ui', is_good ? 'heal-floater' : 'damage-floater'), 1, [1 - p * 0.5, 1 - p * 0.5, 1 - p * 0.5, 1]);
    z -= 0.1;
  }
  for (let ii = floaters.length - 1; ii >= 0; --ii) {
    let floater = floaters[ii];
    floater.t += dt;
    if (floater.t > FLOATER_TIME + FLOATER_FADE_TIME) {
      floaters.splice(ii, 1);
    } else {
      drawFloater(floater);
    }
  }
}

function drawAlert(dt: number): void {
  if (!combat_state.alert) {
    return;
  }
  assert(combat_state.alert_counter);
  combat_state.alert_counter -= dt;
  if (combat_state.alert_counter <= 0) {
    combat_state.alert_counter = 0;
    combat_state.alert = undefined;
    return;
  }

  drawRect(MESSAGES_X - 2, MESSAGES_Y, MESSAGES_X + MESSAGES_W + 2, MESSAGES_Y + MESSAGES_H,
    Z.UI + 5, palette[(combat_state.alert_counter % 200) > 150 ? COLOR_BLACK : COLOR_MAGENTA]);
  markdownAuto({
    font_style: style_white_shadow,
    x: MESSAGES_X,
    y: MESSAGES_Y,
    h: MESSAGES_H,
    w: MESSAGES_W,
    z: Z.UI + 6,
    text: combat_state.alert,
    align: ALIGN.HWRAP | ALIGN.HVCENTER,
  });
}

function stateCombat(dt: number): void {
  doRepalette();

  musicManager(combat_state.music_track);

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
  combat_state.skill_preview = null;

  let resolution = orderEnts();

  if (combat_state.counter && !resolution && !combat_state.very_first_tick) {
    combat_state.counter -= dt;
    if (combat_state.counter <= 0) {
      combat_state.counter = max(1, combat_state.counter + COMBAT_TICK_TIME);
      if (combat_state.shift_px) {
        combat_state.shift_px--;
      } else {
        let team_first = order[0][0];
        assert(team_first);
        let order_first = combat_state[team_first][order[0][1]];
        assert(order_first);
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
  combat_state.very_first_tick = false;

  if (keyDownEdge(KEYS.F)) {
    repaletteToggle();
  }

  autoAtlas('ui', 'combatframe').draw({
    x: 0, y: 0, z: 1, w: 320, h: 200,
  });

  if (combat_state.active_player !== -1 && !anim && !resolution) {
    playerChoice();
  }

  drawPartyList();
  drawEnemyList();
  drawMessages();
  drawTurnOrder();
  drawFloaters(dt);
  drawAlert(dt);

  if (MODE_DEVELOPMENT && keyDownEdge(KEYS.K)) {
    resolution = 'escaped';
  }
  if (MODE_DEVELOPMENT && keyDownEdge(KEYS.L)) {
    resolution = 'won';
  }

  if (resolution && !anim) {
    let egglevel = -1;
    let eggguys: EntCombatStats[] = [];
    let was_superboss = false;
    for (let ii = 0; ii < combat_state.enemies.length; ++ii) {
      let enemy = combat_state.enemies[ii];
      if (enemy.monid === 'l6bossa') {
        was_superboss = true;
      }
      if (enemy.level > egglevel) {
        egglevel = enemy.level;
        eggguys = [enemy];
      } else if (enemy.level === egglevel) {
        eggguys.push(enemy);
      }
    }
    assert(eggguys.length);
    let eggguy = eggguys[randInt(eggguys.length)];
    let cb = combat_state.finish_cb;
    resolveCombat();
    if (resolution === 'won') {
      playSound('victory');
      msgPush('The party has triumphed!');
      let { victories_per_floor, floor: floor_id } = myEnt().data;
      victories_per_floor[floor_id] = (victories_per_floor[floor_id] || 0) + 1;
      returnToPlay();
      if (!was_superboss) {
        awardLoot({
          level: min(eggguy.level, 4),
          elem: eggguy.elem,
          monid: eggguy.monid!,
        });
      }
      cb(false);
    } else {
      returnToPlay();
      if (resolution === 'lost') {
        playSound('fail');
        deadOpen(was_superboss);
      } else {
        playSound('escape');
        cb(true);
        msgPush('The party has escaped.');
      }
    }
  }
}

type Encounter = {
  name: string;
  text: string | string[];
  monsters?: string[];
};
const ENCOUNTERS: TSMap<Encounter> = {
  f11a: {
    name: 'turtle',
    text: 'One monster wanders around near the entrance.  It meanders over to you and attacks.',
    monsters: ['l1b'],
  },
  f11b: {
    name: 'goblin',
    text: 'Monsters are everywhere in this cave, some turn to you and attack!',
    monsters: ['l1a', 'l1b', 'l1e'],
  },
  f11c: {
    name: 'goblin',
    text: 'Monsters swarm at you from all sides',
    monsters: ['l1a', 'l1a', 'l1e', 'l1e', 'l1c'],
  },
  f11d: {
    name: 'turtle',
    text: '"You won\'t ever find the idol that we\'ve carefully hidden in the only' +
    ' locations nearby you could possibly search!"\n\nThey attack.',
    monsters: ['l1b', 'l1c', 'l1d'],
  },
  f11e: {
    name: 'person1',
    text: [
      'We are the Monster Independence Liberation Front, all monsters deserve to be free!',
      'YOU\'RE THE M.I.L... ?',
      'Umm, yes.  Die, oppressor.',
    ],
    monsters: ['l1b', 'l1a', 'l1e'],
  },
  f11boss: {
    name: 'boss1',
    text: 'I am the [c=cyansh]GREAT RINALDO[/c] and I will die before you obtain this key to the ruins!',
    monsters: ['l2bossa'],
  },

  f21a: {
    name: 'person5',
    text: [
      'Hey Rinaldo, did you bring us some more potions?',
      'UMM... NO',
      'Hey, you\'re not Rinaldo!  Die, collaborator!',
    ],
    monsters: ['l2a', 'l2b', 'l1e'],
  },
  f21b: {
    name: 'lizard',
    text: 'Many sickly monsters mill about here, clearly starved and hungry.' +
      '  Before you can decide whether or not to put them out of their misery, they attack!',
    monsters: ['l2b', 'l1a', 'l1d', 'l1e', 'l1c'],
  },
  f21c: {
    name: 'flowergirl1',
    text: 'The battle cry of [c=cyansh]For the cute little monsters![/c] rings in your ears before the fray is joined.',
    monsters: ['l2c', 'l2a', 'l1c'],
  },
  f21boss: {
    name: 'boss2',
    text: 'I am the [c=cyansh]AMAZING HUMPHREY[/c] and you cannot possibly defeat me and take this key!',
    monsters: ['l2bossb', 'l2f', 'l2f'],
  },

  f31a: {
    name: 'person4',
    text: [
      'Is that you, Hump?',
      'NO.',
      'Hey, he said to never call him that.\n\nOh, sorry... [COUGH] Is that you, Humphrey?',
      'STILL NO.',
      'Oh... who are you?',
      'PIZZA DELIVERY?',
      'You attack.',
    ],
    monsters: ['l2b', 'l2e', 'l2c'],
  },
  f31b: {
    name: 'saheggin',
    text: 'This side chapel appears to have been turned into a monster nursery.',
    monsters: ['l1d', 'l1d', 'l1a', 'l1b', 'l1c', 'l1e'],
  },
  f31c: {
    name: 'flowergirl2',
    text: 'What appears to be a crazed hippy yells something unintelligible about "enslavers" and charges at you.',
  },
  f31boss: {
    name: 'boss3',
    text: [
      'I am the [c=cyansh]SUPERFLUOUS SAM[/c] and I will stop you!',
      'I DON\'T THINK THAT WORD MEANS WHAT YOU THINK IT MEANS.',
      'Undeterred, he attacks.',
    ],
    monsters: ['l3bossa'],
  },


  f12a: {
    name: 'drake',
    text: 'The monsters go on alert as soon as you approach.',
    monsters: ['l2f', 'l2b', 'l2d', 'l2a'],
  },
  f12b: {
    name: 'slime',
    text: 'You stumble upon some monsters.',
    monsters: ['l2a', 'l2a', 'l2a', 'l2c', 'l2e'],
  },
  f12c: {
    name: 'turtle',
    text: 'That is a [c=cyansh]LOT[/c] of baby monsters.',
    monsters: ['l1b', 'l1b', 'l1c', 'l1c', 'l1a', 'l1a', 'l1d', 'l1e'],
  },
  f13a: {
    name: 'drake',
    text: 'It\'s awfully cold in here, but the monsters seem to love it',
    monsters: ['l2f', 'l3b', 'l3f'],
  },
  f13b: {
    name: 'person2',
    text: 'I was just following orders!  And I have orders to stop you.',
    monsters: ['l3c', 'l3e', 'l3a'],
  },
  f13bossb: {
    name: 'reward1boss',
    text: [
      'You\'ll never stop us!',
      'ACTUALY, I THINK I\'M ABOUT TO...',
      'Well, you [c=cyansh]might[/c] defeat me, but I\'ve already completed my' +
        ' part of the ritual!\n\nYou can\'t possibly stop my brethren too!',
      'WE\'LL SEE ABOUT THAT...',
    ],
    monsters: ['l3bossb'],
  },
  f13bossc: {
    name: 'ogre',
    text: 'A giant beast blocks your way.',
    monsters: ['l3bossc'],
  },
  f22a: {
    name: 'chimera',
    text: 'The monsters here are especially agitated.\n\nPerhaps because some' +
      ' sadistic dungeon designer crammed them into such a tiny room.',
    monsters: ['l4a', 'l3b', 'l3e'],
  },
  f22b: {
    name: 'dragon',
    text: 'You may love dragons, but in this case it\'s quite unrequited.',
    monsters: ['l4e', 'l4e'],
  },
  f22c: {
    name: 'guard',
    text: [
      'You overhear one of the rebels tell another "After this tour of duty,' +
      ' I\'m finally going to marry my sweetheart!"',
      'YOU DO REALIZE WE HAVE NO CHOICE BUT TO ATTACK YOU NOW...',
      'Aww, frak.  I was one day away from a promotion too!'
    ],
    monsters: ['l4d', 'l4b', 'l3b', 'l3c'],
  },
  f22d: {
    name: 'drake',
    text: 'That is a [c=cyansh]LOT[/c] of baby monsters.',
    monsters: ['l2f', 'l2f', 'l2f', 'l2f', 'l2f', 'l2e', 'l2d', 'l2c'],
  },
  f23a: {
    name: 'chimera',
    text: 'As usual, some monsters block your path.',
    monsters: ['l4a', 'l4a', 'l4e', 'l4d'],
  },
  f23b: {
    name: 'dragon',
    text: 'This dragon loves you.  For dinner.',
    monsters: ['l4e', 'l4b', 'l4c', 'l4d'],
  },
  f23c: {
    name: 'person7',
    text: 'A battle cry of [c=cyansh]For the bunnies![/c] rings loud through the depths.',
    monsters: ['l4a', 'l4b', 'l4c', 'l4d'],
  },
  f23bossb: {
    name: 'l4bossb',
    text: 'You\'ll never take my potion!',
    monsters: ['l4bossb'],
  },
  f23bossa: {
    name: 'reward3boss',
    text: 'You fools dare interrupt me?!  Once I put a stop to you, the' +
      ' [c=dead]Beast of Ultimate Destruction[/c] will finally be free!',
    monsters: ['l5bossa', 'l4b', 'l4c'],
  },
  f32b: {
    name: 'ogre',
    text: 'You are stopped by two single-headed eggres.',
    monsters: ['l3c', 'l3c'],
  },
  f32c: {
    name: 'kerberos',
    text: 'More monsters.  Yay.',
    monsters: ['l3d', 'l3d', 'l3d', 'l3f'],
  },
  f32d: {
    name: 'scorpion',
    text: 'Some especially powerful monsters blocks your way.',
    monsters: ['l3e', 'l3e', 'l3a', 'l3b'],
  },
  f33a: {
    name: 'lamia',
    text: 'The monsters here are enraged at your presence.',
    monsters: ['l3f', 'l4c', 'l3f'],
  },
  f33b: {
    name: 'person3',
    text: '[c=cyansh]I was just following orders!  Is that a valid excuse?[/c]\n\nYou attack.',
    monsters: ['l4d', 'l3c'],
  },
  f33bossa: {
    name: 'reward2boss',
    text: [
      'Kill me if you want, I\'ve already done my part.',
      'WHAT ARE YOU DOING, EXACTLY?',
      'You\'re trying to stop us, and you don\'t know?',
      'YEAH, YOU JUST SEEMED KINDA EVIL.',
      'Well, you seem kind of evil to me, perhaps we\'re the good guys and' +
        ' you\'re just following the orders of a corrupt mayor?',
      'HUH.  WELL, CONVINCE ME.',
      'With my part done, we\'ve just about completely unbound the [c=dead]Beast of Ultimate Destruction[/c]!',
      'OKAY, NEVERMIND...'
    ],
    monsters: ['l4bossa'],
  },
  f33bossd: {
    name: 'echidna',
    text: 'A giant Eggidna and her brood guard this key.',
    monsters: ['l3bossd', 'l3d', 'l3d', 'l3d'],
  },
  superboss: {
    name: 'bunny',
    text: 'He\'s got huge, sharp...\nEh...\nHe can leap about...\nLook at the bones!\n' +
      '[c=magenta]NOTE: Game will NOT save upon defeat here.',
    monsters: ['l6bossa'],
  },
};


function combatStartInternal(foe: string, callback?: (ran: boolean) => void): void {
  let { data } = myEnt();
  let { party } = data;
  playSound('battle');
  queueTransitionDither(500);

  data.danger = 0;
  let monidxes = ENCOUNTERS[foe]?.monsters ? getEncounterForIDs(ENCOUNTERS[foe].monsters) : getEncounterForLevel();
  let music_track: MusicKey = 'combat';

  let enemies: EntCombatStats[] = [];
  let chars: (EntCombatStats | null)[] = [];
  let tiebreaks: number[] = [];
  for (let ii = 0; ii < monidxes.length; ++ii) {
    let mon_def = MONSTERS[monidxes[ii]];
    if (mon_def.id.includes('boss')) {
      if (mon_def.level >= 3) {
        music_track = 'bossfight2';
      } else {
        music_track = 'bossfight1';
      }
    }
    enemies.push({
      ...mon_def,
      hp_max: mon_def.hp,
      sp: 0,
      sp_max: 0,
      t: mon_def.id === 'l6bossa' ? 8 : max(0, 2 + randInt(6) - mon_def.spd),
      tiebreak: -1,
      attacking: false,
      defending: false,
      running: false,
      monid: mon_def.id,
    });
    tiebreaks.push(tiebreaks.length);
  }
  for (let ii = 0; ii < party.length; ++ii) {
    let char = party[ii];
    if (char && !char.unhatched) {
      let cs = battleStatsFromCharacter(char);
      chars.push({
        ...cs,
        hp: char.hp,
        hp_max: cs.hp,
        sp: char.sp,
        sp_max: cs.sp,
        t: max(0, 2 + randInt(6) - cs.spd),
        tiebreak: -1,
        attacking: false,
        defending: false,
        running: false,
      });
      tiebreaks.push(tiebreaks.length);
    } else {
      chars.push(null);
    }
  }
  // chars[0].t = 0;
  shuffleArray({
    range: randInt,
  }, tiebreaks);
  for (let ii = 0; ii < enemies.length; ++ii) {
    enemies[ii].tiebreak = tiebreaks.pop()!;
  }
  for (let ii = 0; ii < chars.length; ++ii) {
    if (chars[ii]) {
      chars[ii]!.tiebreak = tiebreaks.pop()!;
    }
  }
  msgClear();

  combat_state = {
    enemies,
    active_player: -1,
    chars,
    t: 0,
    shift_px: 0,
    counter: COMBAT_TICK_TIME,
    choosing_target: false,
    choosing_target_team: 'enemies',
    chose_target: -1,
    choosing_target_reset_index: 0,
    time_estimate: null,
    floaters: [],
    skill_preview: null,
    skill_preview_target: -1,
    very_first_tick: true,
    finish_cb: callback || nop,
    music_track,
  };
  orderEnts();
  if (order[0][0] === 'chars') {
    combat_state.counter = 600;
  }
  anim = null;
  setState(stateCombat);
}

export function combatStart(foe: string, callback?: (ran: boolean) => void): void {
  let encounter = ENCOUNTERS[foe];
  if (!encounter) {
    return combatStartInternal('default', callback);
  }

  if (!encounter.text) {
    return combatStartInternal(foe, callback);
  }

  let lines = Array.isArray(encounter.text) ? encounter.text : [encounter.text];
  let step = 0;
  function doStep(): void {
    dialogPush({
      name: encounter!.name,
      text: lines[step],
      buttons: [{
        label: lines[step + 1] || '',
        cb: function () {
          step += 2;
          if (lines[step]) {
            doStep();
          } else {
            combatStartInternal(foe, callback);
          }
        }
      }]
    });
  }
  doStep();
}

export function combatStartup(): void {
  font = uiGetFont();
}
