import assert from 'assert';
import {
  actionBindKB,
  actionBindPad,
  actionEdge,
  ActionKey,
  actionRegister,
} from 'glov/client/actions';
import { autoResetSkippedFrames } from 'glov/client/auto_reset';
import { autoAtlas, autoAtlasSwap } from 'glov/client/autoatlas';
import { bindKB, bindLayerRegister } from 'glov/client/binds';
import { blend } from 'glov/client/blend';
import { MODE_DEVELOPMENT } from 'glov/client/client_config';
import { cmd_parse } from 'glov/client/cmds';
import * as engine from 'glov/client/engine';
import { ClientEntityManagerInterface } from 'glov/client/entity_manager_client';
import {
  ALIGN,
  Font,
  FontStyle,
  fontStyleAlpha,
} from 'glov/client/font';
import {
  inputClick,
  inputPadMode,
  inputTouchMode,
  keyDownEdge,
  KEYS,
  mousePos,
} from 'glov/client/input';
import { markdownAuto } from 'glov/client/markdown';
import { markdownSetColorStyle } from 'glov/client/markdown_renderables';
import { musicStartup } from 'glov/client/music';
import { ClientChannelWorker, netSubs } from 'glov/client/net';
import * as settings from 'glov/client/settings';
import {
  settingsRegister,
} from 'glov/client/settings';
import {
  SPOT_NAVTYPE_EXTENDED,
  SPOT_NAVTYPE_SIMPLE,
  spotSetNavtype,
  spotSuppressPad,
} from 'glov/client/spot';
import {
  Sprite,
  spriteClipPop,
  spriteClipPush,
  spriteCreate,
} from 'glov/client/sprites';
import { textureLoadCount, texturesDelayStreamingPostLoad } from 'glov/client/textures';
import * as transition from 'glov/client/transition';
import {
  ButtonStateString,
  buttonText,
  drawBox,
  drawLine,
  drawRect,
  drawRect2,
  modalDialog,
  playUISound,
  uiGetFont,
  uiTextHeight,
} from 'glov/client/ui';
import { webFSAPI } from 'glov/client/webfs';
import {
  DataObject,
  EntityID,
  TSMap,
} from 'glov/common/types';
import { clamp, easeIn, easeOut, empty, ridx, spiralPos } from 'glov/common/util';
import {
  JSVec2,
  JSVec3,
  JSVec4,
  v3iAddScale,
  v3iNormalize,
  v3iScale,
  v3set,
  v4set,
  Vec2,
  Vec3,
  vec3,
  vec4,
} from 'glov/common/vmath';
import { CRAWLER_EVICT_OVERLAPPING_ENTS, CRAWLER_IS_ONLINE, CRAWLER_TURN_BASED } from '../common/crawler_config';
import {
  BLOCK_MOVE,
  CrawlerLevel,
  crawlerLoadData,
  dirMod,
  DirType,
} from '../common/crawler_state';
import {
  aiDoFloor,
  aiStepFloor,
  AIStepPayload,
} from './ai';
// import './client_cmds';
import {
  clientEntitiesStartup,
  myEnt,
} from './client_entities';
import { choiceListChoice, choiceListInit, choiceListSkip, combatStart, combatStartup } from './combat';
import {
  buildModeActive,
  crawlerBuildModeUI,
} from './crawler_build_mode';
import {
  crawlerCommStart,
  crawlerCommWant,
} from './crawler_comm';
import {
  controllerOnBumpEntity,
  CrawlerController,
  crawlerControllerTouchHotzonesAuto,
} from './crawler_controller';
import {
  crawlerEntityClientStartupEarly,
  crawlerEntityManager,
} from './crawler_entity_client';
import {
  crawlerMapViewDraw,
  crawlerMapViewStartup,
  mapViewActive,
  mapViewSetActive,
  mapViewToggle,
} from './crawler_map_view';
import {
  crawlerBuildModeActivate,
  crawlerController,
  crawlerGameState,
  crawlerPlayBottomOfFrame,
  crawlerPlayInitOffline,
  crawlerPlayStartup,
  crawlerPlayTopOfFrame,
  crawlerPlayWantMode,
  crawlerPrepAndRenderFrame,
  crawlerSaveGame,
  crawlerScriptAPI,
  crawlerTurnBasedMovePreStart,
  crawlerTurnBasedScheduleStep,
  getScaledFrameDt,
  TurnBasedStepReason,
} from './crawler_play';
import {
  crawlerRenderViewportSet,
  crawlerRenderVisRadiusSet,
  renderSet3DOffset,
  renderSetScreenShake,
  renderViewportShear,
} from './crawler_render';
import {
  crawlerEntInFront,
  crawlerRenderEntitiesStartup,
  EntityDrawableSprite,
} from './crawler_render_entities';
import { crawlerScriptAPIDummyServer } from './crawler_script_api_client';
import { crawlerOnScreenButton } from './crawler_ui';
import { dialogPortraitRender } from './dialog_data';
import {
  dialog,
  dialogActive,
  dialogMoveLocked,
  DialogParam,
  dialogPush,
  dialogReset,
  dialogRun,
  dialogStartup,
} from './dialog_system';
import {
  CharData,
  entitiesAt,
  EntityClient,
  EntityDataClient,
  entityManager,
  Item,
} from './entity_game_client';
import {
  FONT_HEIGHT,
  game_height,
  game_width,
  MOVE_BUTTON_H,
  MOVE_BUTTON_W,
  MOVE_BUTTON_XPAD,
  MOVE_BUTTON_YPAD,
  render_height,
  render_width,
  VIEWPORT_X0,
  VIEWPORT_Y0,
} from './globals';
import { levelGenTest } from './level_gen_test';
import { chatUI, doRepalette, repaletteToggle } from './main';
import {
  applyCharStats,
  battleStatsFromCharacter,
  ELEMENT_NAMES,
  MAX_FIGHTS_PER_FLOOR,
  MAX_LEVEL,
  maxElementalAffinity,
  Milestone,
  milestoneOneline,
  MILESTONES,
  POTION_SIZE,
  xpToLevel,
} from './mechanics';
import { msgClear, msgPush, msgRender } from './message_log';
import { monsterById, monsterByLevelAndElem } from './monsters';
import { MusicKey, musicManager } from './musicmanager';
import { palette, palette_font } from './palette';
import { renderAppStartup } from './render_app';
import { GameSoundID } from './sound_data';
import {
  statusPush,
  statusSet,
  statusTick,
} from './status';
import {
  COLOR_BLACK,
  COLOR_CYAN,
  COLOR_MAGENTA,
  COLOR_WHITE,
  style_buttontext,
  style_cyan,
  style_cyan_on_black,
  style_dark,
  style_dead,
  style_enemies,
  style_fire,
  style_hotkey,
  style_hotkey_on_white,
  style_ice,
  style_incoming_damage,
  style_incoming_miss,
  style_light,
  style_magenta,
  style_players,
  style_text,
  style_white,
  style_white_shadow,
} from './styles';
import { fmthotkey } from './textutil';
import { setScore } from './title';
import { uiActionClear, uiActionCurrent, uiActionTick } from './uiaction';
import { deadOpen } from './uiaction_dead';
import { inventoryOpen, ITEM_NAMES } from './uiaction_inventory';
import { pauseMenuActive, pauseMenuOpen } from './uiaction_pause_menu';
import { viewCharacter } from './uiaction_view_character';

// eslint-disable-next-line @typescript-eslint/no-unused-vars
const { atan2, ceil, exp, floor, max, min, random, round, sin, PI } = Math;

declare module 'glov/client/settings' {
  export let ai_pause: 0 | 1; // TODO: move to ai.ts
  export let show_fps: 0 | 1;
  export let depixel: 0 | 1;
  export let palchoice: number;
}

declare module 'glov/client/actions' {
  interface ActionRegistry {
    menu: 0;
    wait: 0;
    map: 0;
    build_mode: 0;
    items: 0;
    party: 0;
    danger: 0;
    order: 0;
    viewelem: 0;
  }
}

// const ATTACK_WINDUP_TIME = 1000;
const MINIMAP_X = 188;
const MINIMAP_Y = 66;
const MINIMAP_W = 65;
const MINIMAP_H = 74;
const MINIMAP_STEP_SIZE = 6;
const MINIMAP_TILE_SIZE = MINIMAP_STEP_SIZE * 7/6;
const FULLMAP_STEP_SIZE = MINIMAP_STEP_SIZE;
const FULLMAP_TILE_SIZE = FULLMAP_STEP_SIZE * 7/6;
const COMPASS_X = MINIMAP_X;
const COMPASS_Y = MINIMAP_Y + MINIMAP_H;
const DO_COMPASS = false;
const DO_MOVEMENT_BUTTONS = true;

const DIALOG_RECT = {
  x: 0,
  w: game_width,
  y: 0,
  h: game_height,
};

type Entity = EntityClient;

let font: Font;

let controller: CrawlerController;

let button_sprites: Record<ButtonStateString, Sprite>;
let button_sprites_down: Record<ButtonStateString, Sprite>;
let button_sprites_notext: Record<ButtonStateString, Sprite>;
let button_sprites_notext_down: Record<ButtonStateString, Sprite>;
type BarSprite = {
  min_width?: number;
  bg: Sprite;
  hp: Sprite;
  empty?: Sprite;
};
let bar_sprites: {
  healthbar: BarSprite;
};

export function queueTransition(): void {
  if (engine.isOutOfTick()) {
    return;
  }
  transition.queue(Z.TRANSITION_FINAL, transition.fade(200));
}

export function randInt(range: number): number {
  return floor(random() * range);
}

export function playSoundFromEnt(ent: Entity, sound_id: GameSoundID): void {
  let pos = ent.getData<JSVec3>('pos')!;

  playUISound(sound_id, {
    pos: [pos[0] + 0.5, pos[1] + 0.5, 0.5],
    volume: 1,
  });
}

export function playSound(sound_id: GameSoundID): void {
  playUISound(sound_id);
}

function aiStep(reason: TurnBasedStepReason): void {
  if (buildModeActive()) {
    return;
  }
  // playSound('button_click');
  let game_state = crawlerGameState();
  let script_api = crawlerScriptAPI();
  script_api.is_visited = true; // Always visited for AI
  let payload: AIStepPayload = {
    reason,
  };
  aiStepFloor({
    floor_id: game_state.floor_id,
    game_state,
    entity_manager: entityManager(),
    defines: engine.defines,
    ai_pause: Boolean(settings.ai_pause || engine.defines.LEVEL_GEN),
    script_api,
    distance_limit: 9,
    payload,
  });
}

function floorIsTown(): boolean {
  return Boolean(crawlerGameState().level?.props?.is_town);
}

function drawBar(
  bar: BarSprite,
  x: number, y: number, z: number,
  w: number, h: number,
  p: number,
): number {
  p = min(p, 1);
  const MIN_VIS_W = bar.min_width || 4;
  let full_w = round(p * w);
  if (p > 0 && p < 1) {
    full_w = clamp(full_w, MIN_VIS_W, w - 1); // dcexjam26
  }
  let empty_w = w - full_w;
  drawBox({
    x, y, z,
    w, h,
  }, bar.bg, 1);
  if (full_w) {
    drawBox({
      x, y,
      w: full_w, h,
      z: z + 1,
    }, bar.hp, 1);
  }
  if (empty_w && bar.empty) {
    let temp_x = x + full_w;
    if (full_w) {
      temp_x -= 2;
      empty_w += 2;
    }
    drawBox({
      x: temp_x, y,
      w: empty_w, h,
      z: z + 1,
    }, bar.empty, 1);
  }
  return full_w;
}

export function drawHealthBar(
  x: number, y: number, z: number,
  w: number, h: number,
  hp: number, hp_max: number,
  show_text: boolean
): void {
  drawBar(bar_sprites.healthbar, x, y, z, w, h, clamp(hp / hp_max, 0, 1));
  if (show_text) {
    font.drawSizedAligned(style_text, x, y + (settings.pixely > 1 ? 0.5 : 0), z+2,
      h*32/48, ALIGN.HVCENTERFIT,
      w, h, `${floor(hp)}`);
  }
}

function drawFrames(): void {
  autoAtlas('ui', 'frame').draw({
    x: 0, y: 0, w: 320, h: 200,
    z: Z.FRAMES,
  });
  autoAtlas('ui', 'frame-highz').draw({
    x: 0, y: 0, w: 320, h: 200,
    z: Z.FRAMES_HIGH,
  });
  if (dialogActive()) {
    drawRect(0, game_height - 2, 2, game_height, Z.FRAMES_HIGH + 1, palette[COLOR_BLACK]);
  }
}

// const HP_BAR_W = 60;
const HP_BAR_H = 12;
// const HP_X = VIEWPORT_X0 + floor((render_width - HP_BAR_W)/2);
// const HP_Y = VIEWPORT_Y0 + render_height + 2; // dcexjam26 - HP_BAR_H - 8;
let color_temp = vec4();
type IncomingDamage = {
  start: number;
  msg: string;
  from: number; // 0 = front, 1 = right, 2 = back, etc
  style: string;
  pos?: JSVec2;
};
let incoming_damage: IncomingDamage[] = [];
const DAMAGE_HEIGHT = floor(render_height / 16);
const DAMAGE_GRID_CELLS = 7;
const DAMAGE_GRID_CELL_W = render_width / DAMAGE_GRID_CELLS;
const DAMAGED_GRID_PREF: JSVec2[] = [
  [floor(DAMAGE_GRID_CELLS/2), 1],
  [DAMAGE_GRID_CELLS - 1, 2],
  [floor(DAMAGE_GRID_CELLS/2), 1],
  [0, 2],
];
let screen_shake = 0;
function drawStatsOverViewport(): void {
  let my_ent = myEnt();
  assert(my_ent.isMe());
  // let { hp, hp_max } = my_ent.data.stats;
  // drawHealthBar(HP_X, HP_Y, my_ent.isAlive() ? Z.UI : Z.CONTROLLER_FADE - 3,
  //   HP_BAR_W, HP_BAR_H, blend('myhp', hp), hp_max, true);

  // Draw damage "floaters" on us, but on the UI layer
  if (autoResetSkippedFrames('incoming_damage')) {
    incoming_damage.length = 0;
  }
  let blink = 1;
  let used_pos: undefined | TSMap<true>;
  for (let ii = incoming_damage.length - 1; ii >= 0; --ii) {
    let floater = incoming_damage[ii];
    const { from } = floater;
    let elapsed = engine.frame_timestamp - floater.start;
    const FLOATER_TIME = 750; // not including fade
    const FLOATER_FADE = 250;
    const BLINK_TIME = 250;
    let alpha = 1;
    if (elapsed > FLOATER_TIME) {
      alpha = 1 - (elapsed - FLOATER_TIME) / FLOATER_FADE;
      if (alpha <= 0) {
        ridx(incoming_damage, ii);
        continue;
      }
    }

    if (!floater.pos) {
      if (!used_pos) {
        used_pos = {};
        for (let jj = 0; jj < incoming_damage.length; ++jj) {
          let other = incoming_damage[jj];
          if (other.pos) {
            used_pos[other.pos.join(',')] = true;
          }
        }
      }
      let start_pos = DAMAGED_GRID_PREF[from];
      if (!used_pos[start_pos.join(',')]) {
        floater.pos = start_pos;
      } else {
        // choose an open position if something is already in the preferred spot
        let tries = 5;
        do {
          let pos: JSVec2;
          if (from === 0) {
            pos = [
              start_pos[0] + (randInt(5) - 2) / 2,
              start_pos[1] + randInt(2),
            ];
          } else if (from === 1 || from === 3) {
            pos = [
              start_pos[0],
              start_pos[1] - 2 + randInt(5),
            ];
          } else {
            pos = [
              start_pos[0] + (randInt(3) - 1)/2,
              start_pos[1] - randInt(2),
            ];
          }
          if (!used_pos[pos.join(',')] || --tries < 0) {
            floater.pos = pos;
            break;
          }
        } while (true);
      }
    }

    if (elapsed < BLINK_TIME && floater.style !== 'miss') {
      blink = min(blink, elapsed / BLINK_TIME);
    }
    let float = 0.5 + 0.5 * easeOut(min(elapsed / 250, 1), 2);
    let floaty = easeOut(elapsed / (FLOATER_TIME + FLOATER_FADE), 2) * 10;
    let posx = VIEWPORT_X0 + (floater.pos[0] + 0.5) * DAMAGE_GRID_CELL_W;
    let posy = VIEWPORT_Y0 + render_height - (floater.pos[1] + 0.5) * DAMAGE_HEIGHT;
    let damage_height = (floater.style === 'miss' || floater.style === 'whiff' ? 0.667 : 1) * DAMAGE_HEIGHT;
    let font_style = floater.style === 'miss' || floater.style === 'whiff' ?
      style_incoming_miss : style_incoming_damage;
    font.drawSizedAligned(fontStyleAlpha(font_style, alpha),
      posx - 400,
      posy + floaty, Z.FLOATERS,
      damage_height * float, ALIGN.HVCENTER | ALIGN.HWRAP,
      800, 0, floater.msg);
  }
  if (blink < 1) {
    let v = easeOut(blink, 2);
    v4set(color_temp, 1, 0, 1, 0.5 * (1 - v));
    drawRect2({
      x: VIEWPORT_X0,
      y: VIEWPORT_Y0,
      w: render_width,
      h: render_height,
      z: Z.UI - 5,
      color: color_temp,
    });
    screen_shake = 1 - v;
  }
}

let attack_surges: {
  delta: Vec3;
  start: number;
}[] = [];
export function attackSurgeAdd(dx: number, dy: number, strength: number): void {
  let delta = vec3(dx, dy, 0);
  v3iNormalize(delta);
  v3iScale(delta, strength);
  attack_surges.push({
    delta,
    start: engine.frame_timestamp,
  });
}

const ATTACK_TIME = 250;
const ATTACK_IN_PORTION = 0.3;
let attack_camera_offs = vec3();
function calcAttackCameraOffs(): Vec3 {
  if (autoResetSkippedFrames('attack_surges')) {
    attack_surges.length = 0;
  }
  let now = engine.frame_timestamp;
  v3set(attack_camera_offs, 0, 0, 0);
  for (let ii = attack_surges.length - 1; ii >= 0; --ii) {
    let surge = attack_surges[ii];
    let t = now - surge.start;
    if (t >= ATTACK_TIME) {
      ridx(attack_surges, ii);
      continue;
    }
    t /= ATTACK_TIME;
    if (t < ATTACK_IN_PORTION) {
      t /= ATTACK_IN_PORTION;
      t = easeOut(t, 2);
    } else {
      t = 1 - (t - ATTACK_IN_PORTION) / (1 - ATTACK_IN_PORTION);
      t = easeIn(t, 2);
    }
    v3iAddScale(attack_camera_offs, surge.delta, t * 0.22);
  }
  return attack_camera_offs;
}

const ENEMY_HP_BAR_W = render_width / 4;
const ENEMY_HP_BAR_X = VIEWPORT_X0 + (render_width - ENEMY_HP_BAR_W)/2;
const ENEMY_HP_BAR_Y = VIEWPORT_Y0 + 8;
const ENEMY_HP_BAR_H = HP_BAR_H;
function drawEnemyStats(ent: Entity): void {
  let stats = ent.data.stats;
  if (!stats) {
    return;
  }
  let hp = ent.getData('stats.hp', 0);
  let hp_max = ent.getData('stats.hp_max', 0);
  let bar_h = ENEMY_HP_BAR_H;
  let show_text = true;
  drawHealthBar(ENEMY_HP_BAR_X, ENEMY_HP_BAR_Y, Z.UI, ENEMY_HP_BAR_W, bar_h,
    hp ? blend(`enemyhp${ent.id}`, hp) : 0, hp_max, show_text);
  if (ent.display_name) {
    font.drawSizedAligned(style_text, ENEMY_HP_BAR_X, ENEMY_HP_BAR_Y + bar_h, Z.UI,
      uiTextHeight(), ALIGN.HVCENTER,
      ENEMY_HP_BAR_W, bar_h, ent.display_name);
  }
}

function doEngagedEnemy(): void {
  let game_state = crawlerGameState();
  let level = game_state.level;
  if (
    !level ||
    crawlerController().controllerIsAnimating(0.75) ||
    controller.transitioning_floor
  ) {
    return;
  }
  let target_ent = crawlerEntInFront<Entity>();
  if (target_ent && myEnt().isAlive()) {
    drawEnemyStats(target_ent);
  }
}

// TODO: move into crawler_play?
const MSG_STEP_DELAY = 200; // set to non-zero to delay multiple floaters added at the same time
export function addFloater(
  ent_id: EntityID,
  message: string | null,
  anim?: string,
  blink_good?: boolean,
  size_mult?: number
): void {
  let ent = crawlerEntityManager().getEnt(ent_id);
  if (ent) {
    if (message) {
      if (!ent.floaters) {
        ent.floaters = [];
      }
      let start = engine.frame_timestamp;
      let yoffs = 0;
      if (ent.floaters.length) {
        let last_start = ent.floaters[ent.floaters.length - 1].start;
        if (last_start >= start) {
          // happened on this frame, or was delayed until after it
          start = max(start, ent.floaters[ent.floaters.length - 1].start + MSG_STEP_DELAY);
          yoffs = ent.floaters.length;
        }
      }
      ent.floaters.push({
        start,
        msg: message,
        blink_good,
        yoffs,
        size_mult,
        xoffs: random() * 2 - 1,
      });
    }
    if (ent.triggerAnimation && anim) {
      ent.triggerAnimation(anim);
    }
  }
}

let autosave_countdown = 10;
export function autosave(): void {
  autosave_countdown = 10;
  setScore();
  if (engine.defines.NOAUTOSAVE) {
    if (engine.DEBUG) {
      statusPush('Skipped auto-save.').fade();
    }
    return;
  }
  crawlerSaveGame('auto');
  if (engine.DEBUG) {
    statusPush('Auto-saved.').fade();
  }
}

export function attackPlayer(source: Entity, target: Entity, style: string, message: string): void {
  assert.equal(myEnt(), target);
  let dx = source.data.pos[0] - target.data.pos[0];
  let dy = source.data.pos[1] - target.data.pos[1];
  let abs_angle = round(1 - atan2(dx, dy) / (PI/2));
  let rot = dirMod(-abs_angle + crawlerController().getEffRot() + 8);
  incoming_damage.push({
    start: engine.frame_timestamp,
    msg: message,
    from: rot,
    style,
  });

  let dss = (source as unknown as EntityDrawableSprite).drawable_sprite_state;
  dss.surge_at = engine.frame_timestamp;
  dss.surge_time = 250;
}

function bumpEntityCallback(target_ent: Entity): void {
  let me = myEnt();
  if (target_ent && target_ent.isAlive() && target_ent.isEnemy() && me.isAlive()) {
    addFloater(target_ent.id, 'POW!', '');
    attackSurgeAdd(target_ent.data.pos[0] - me.data.pos[0], target_ent.data.pos[1] - me.data.pos[1], 1);
    crawlerTurnBasedScheduleStep(250, 'attack');
  }
}

export function minibar(x: number, y: number, w: number, v: number, v_max: number): void {
  let filled_w = round(v / v_max * w);
  if (v < v_max) {
    filled_w = min(filled_w, w - 1);
  }
  if (v > 0) {
    filled_w = max(filled_w, 1);
  }
  drawLine(x, y + 0.5, x + filled_w, y + 0.5, Z.UI, 1, 1, palette[COLOR_CYAN], 0);
  if (filled_w !== w) {
    drawLine(x + filled_w, y + 0.5, x + w, y + 0.5, Z.UI, 1, 1, palette[COLOR_MAGENTA], 0);
  }
}

// specifically for chooseCharacter
let modal_message: string | null = null;
let choose_character_cb: null | ((char_idx: number) => void) = null;
let choose_character_include_empty = false;
let choose_character_can_cancel = true;
let choose_character_skip_first = false;
let choose_character_no_expand = false;

function chooseCharacter(msg: string, cb: (char_idx: number) => void): void {
  modal_message = msg;
  choose_character_cb = cb;
  choose_character_can_cancel = true;
  choose_character_include_empty = false;
  choose_character_skip_first = false;
  choose_character_no_expand = false;
}

type LootInfo = {
  level: number;
  elem: number;
  monid: string;
};
let awarding_loot: LootInfo | null = null;
let moving_character: null | { idx: number } = null;

function drawPartyList(): void {
  let { data } = myEnt();
  let { party } = data;

  let x0 = floor(blend('partyx',
    (choose_character_cb || moving_character) && !choose_character_no_expand || awarding_loot ?
    5 : 190));
  let do_extra = x0 < 190;
  let y0 = 3;
  let y = y0;
  let cw = [
    6, 2,
    76, 2,
    20, 5,
    15,
    ...(do_extra ? [
      5,
      15, 2,
      15, 2,
      28, 2,
      28, 2,
      20, 2,
      20, 2,
      20, 2,
      20
    ] : []),
  ];
  let cx = [x0];
  for (let ii = 1; ii < cw.length; ++ii) {
    cx[ii] = cx[ii-1] + cw[ii-1];
  }
  let x1 = game_width - 4;

  spriteClipPush(Z.UI, x0 - 1, y, x1 - x0 + 1, 200);

  let header = {
    y,
    align: ALIGN.HCENTER,
  };
  let header_style = [
    style_cyan,
    style_cyan,
    style_cyan,
    style_cyan,
    style_cyan,
    style_cyan,
    style_cyan,
    style_fire,
    style_ice,
    style_light,
    style_dark,
  ];
  [
    'PARTY',
    'HP',
    'SP',
    ...(do_extra ? [
      'Lv',
      'XP',
      'ATK',
      'DEF',
      'Fr',
      'Ic',
      'Lt',
      'Dk',
    ] : []),
  ].forEach((text, idx) => {
    font.draw({
      ...header,
      style: header_style[idx],
      x: cx[2*idx + 2],
      w: cw[2*idx + 2],
      text,
    });
  });
  y += FONT_HEIGHT;
  if (choose_character_cb) {
    let num_choices = 0;
    for (let ii = 0; ii < party.length; ++ii) {
      let char = party[ii];
      if (char || choose_character_include_empty) {
        num_choices++;
      }
    }
    if (awarding_loot || moving_character) {
      ++num_choices; // remove/discard
    }
    if (choose_character_skip_first) {
      --num_choices; // skip first
    }
    choiceListInit('mainparty', x0 - 1, y, Z.UI, x1 - x0 + 1, num_choices, 12, 12, 9,
      COLOR_WHITE, style_cyan_on_black, style_white);
  }
  for (let ii = 0; ii < party.length; ++ii) {
    let char = party[ii];
    font.draw({
      text: `${ii+1}`,
      color: palette_font[COLOR_CYAN],
      x: cx[0],
      y,
    });
    if (char) {
      let { name, hp, hp_max, sp, sp_max, unhatched } = char;
      if (unhatched) {
        let bs = battleStatsFromCharacter(char);
        name = `L${char.level} ${ELEMENT_NAMES[bs.elem]} Egg`;
      }
      let skip = choose_character_skip_first && ii === 0;
      if (choose_character_cb && !skip) {
        if (choiceListChoice(name, KEYS['1'] + ii, undefined, undefined, true)) {
          modal_message = null;
          let cb = choose_character_cb;
          choose_character_cb = null;
          cb(ii);
        }
      } else {
        if (choose_character_cb && skip) {
          choiceListSkip();
        }
        markdownAuto({
          text: name,
          font_style: hp ? style_white : style_dead,
          x: cx[2],
          y,
        });
      }

      if (hp && !unhatched) {
        let idx = 4;
        // eslint-disable-next-line no-loop-func
        function line(text: string | number, style: FontStyle): void {
          font.draw({
            text: `${text}`,
            style,
            x: cx[idx],
            w: cw[idx],
            y,
            align: ALIGN.HCENTER,
          });
          idx += 2;
        }
        let eff_hp = blend(`charhp${ii}`, hp);
        minibar(cx[idx], y + 9, cw[idx], eff_hp, hp_max);
        line(round(eff_hp), hp === hp_max ? style_cyan : style_magenta);
        let eff_sp = blend(`charsp${ii}`, sp);
        minibar(cx[idx], y + 9, cw[idx], eff_sp, sp_max);
        line(round(eff_sp), sp === sp_max ? style_cyan : style_magenta);

        if (do_extra) {
          let bs = battleStatsFromCharacter(char);
          line(char.level, style_cyan);
          line(char.xp, style_cyan);
          line(bs.atk, style_cyan);
          line(bs.def, style_cyan);
          for (let elem = 0; elem < 4; ++elem) {
            line(char.elems[elem], elem === bs.elem ? header_style[elem + 7] : style_cyan);
          }
        }
      } else if (!hp) {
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
      if (choose_character_cb) {
        if (choose_character_include_empty) {
          if (choiceListChoice('', KEYS['1'] + ii, undefined, undefined, true)) {
            modal_message = null;
            let cb = choose_character_cb;
            choose_character_cb = null;
            cb(ii);
          }
        } else {
          choiceListSkip();
        }
      }
      font.draw({
        text: '<EMPTY SLOT>',
        color: palette_font[COLOR_MAGENTA],
        x: cx[2],
        y,
        w: cw[2] + cw[3] + cw[4] + cw[5] + cw[6],
        align: ALIGN.HCENTER,
      });
    }
    y += 12;
  }

  let h = 66;
  if (choose_character_cb && (awarding_loot || moving_character)) {
    h += 12;
    let ii = party.length;
    font.draw({
      text: `${ii+1}`,
      color: palette_font[COLOR_CYAN],
      x: cx[0],
      y,
    });
    font.draw({
      text: moving_character ? 'DROP FROM PARTY' : 'DISCARD EGG',
      color: palette_font[COLOR_MAGENTA],
      x: cx[2],
      y,
      w: cw[2] + cw[3] + cw[4] + cw[5] + cw[6],
      align: ALIGN.HCENTER,
    });
    if (choiceListChoice('', KEYS['1'] + ii, undefined, undefined, true)) {
      modal_message = null;
      let cb = choose_character_cb;
      choose_character_cb = null;
      cb(ii);
    }
  }

  spriteClipPop();

  drawBox({
    x: x0 - 5,
    y: y0 - 3,
    z: Z.UI - 2,
    w: game_width - x0 + 5,
    h,
  }, autoAtlas('ui', 'panel-party'));
}

export function startPotion(id: string): void {
  let { items, party } = myEnt().data;
  let pot: Item | null = null;
  for (let ii = 0; ii < items.length; ++ii) {
    let item = items[ii];
    if (item.id === id) {
      pot = item;
      break;
    }
  }
  if (!pot) {
    playSound('invalid');
    statusPush(`You do not have any ${ITEM_NAMES[id]}`);
    return;
  }
  chooseCharacter(`${pot.count} ${ITEM_NAMES[id]} +${POTION_SIZE[id]}`, function (char_idx) {
    let char = party[char_idx];
    if (!char) {
      return;
    }
    if (!char.hp) {
      playSound('invalid');
      statusPush('They politely decline your potion');
      startPotion(id);
    } else {
      if (id === 'healpot') {
        if (char.hp >= char.hp_max) {
          playSound('invalid');
          statusPush(`${char.name} is already at maximum Health Points`);
          return startPotion(id);
        }
        let newhp = min(char.hp + (POTION_SIZE[id] || 0), char.hp_max);
        let gained = newhp - char.hp;
        char.hp = newhp;
        statusPush(`${char.name} [c=cyansh]${newhp === char.hp_max ? 'fully healed' : `+${gained} HP`}[/c]`);
      } else if (id === 'skillpot') {
        if (char.sp >= char.sp_max) {
          playSound('invalid');
          statusPush(`${char.name} is already at maximum Skill Points`);
          return startPotion(id);
        }
        let newsp = min(char.sp + (POTION_SIZE[id] || 0), char.sp_max);
        let gained = newsp - char.sp;
        char.sp = newsp;
        statusPush(`${char.name} [c=cyansh]${newsp === char.sp_max ? 'fully healed' : `+${gained} SP`}[/c]`);
      } else {
        assert(false);
      }
      playSound(id);
      pot.count--;
      if (pot.count) {
        startPotion(id);
      } else {
        items.splice(items.indexOf(pot), 1);
        statusPush(`You're now out of ${ITEM_NAMES[id]}.`);
      }
    }
  });
  choose_character_no_expand = true;
}

const MOVE_BUTTONS_X0 = game_width - (MOVE_BUTTON_W + MOVE_BUTTON_XPAD) * 3;
const MOVE_BUTTONS_Y0 = game_height - (MOVE_BUTTON_H + MOVE_BUTTON_YPAD) * 2;


function useNoText(): boolean {
  return Boolean(inputTouchMode() || inputPadMode());
}

function checkForAutoEvict(): void {
  let pos = controller.getEffPos();
  let game_state = crawlerGameState();
  let { level } = game_state;
  if (!level) {
    return;
  }
  let cur_cell = level.getCell(pos[0], pos[1]);
  if (!cur_cell || !cur_cell.desc.auto_evict) {
    return;
  }
  if (controller.forceMoveBackwards()) {
    return;
  }
  for (let dir = 0 as DirType; dir < 4; ++dir) {
    if (!(level.wallsBlock(pos, dir, crawlerScriptAPI()) & BLOCK_MOVE)) {
      controller.forceMove(dir);
      return;
    }
  }
  assert(false, 'on an auto_evict, but nowhere to go!');
}

function dangerBar(): void {
  let { danger } = myEnt().data;
  let x = 222;
  let y = 142;
  let w = 10;
  let h = 55;
  let z = Z.UI;
  let is_town = floorIsTown();
  let flash = danger >= 0.94 ? engine.getFrameTimestamp() % 300 > 200 : false;
  autoAtlas('ui', is_town ? 'dangerbar-safe-bg' : flash ? 'dangerbar-bg-flash' : 'dangerbar-bg').draw({
    x, y, z, w, h,
  });
  const DBH = 42;
  x += 6;
  y += 2;
  z++;
  let bar_h = min(round(DBH * danger), DBH);
  if (danger && !is_town) {
    bar_h += round(sin(engine.getFrameTimestamp() * 0.004) * 2);
    bar_h = clamp(bar_h, 1, DBH);
  }
  if (bar_h) {
    drawRect(x + 1, y + DBH - bar_h, x + 2, y + DBH, z, palette[COLOR_WHITE]);
    drawRect(x, y + DBH - bar_h, x + 1, y + DBH + 1, z, palette[COLOR_CYAN]);
    if (bar_h === DBH) {
      drawRect(x + 1, y - 1, x + 2, y, z, palette[COLOR_CYAN]);
    }
  }

  font.draw({
    x: 222,
    y: 187,
    z: Z.UI - 1,
    w: 10,
    text: 'G',
    style: style_white_shadow,
    align: ALIGN.HCENTER,
  });
}

function elemsForLoot(loot: LootInfo): JSVec4 {
  let ret: JSVec4 = [0, 0, 0, 0];
  let base = loot.level*10 - 5; // 5, 15, etc
  base = min(base, 30);
  let elem = loot.elem;
  ret[elem] = base;
  elem ^= 1;
  ret[elem] = 0;
  elem = (elem + 2) % 4;
  if (randInt(2)) {
    elem ^= 1;
  }
  ret[elem] = ceil(base / 2);
  elem ^= 1;
  ret[elem] = floor(base / 4);
  return ret;
}

let onetime_post_loot_hint = false;


const QUIET_LINES = [
  'The dungeon feels quiet now.',
  'An eerie calm settles.',
  'It\'s quiet.  Too quiet?',
  'You no longer hear... anything.',
  'That\'s the last of them for now.',
  'The dungeon quiets.',
  'A quiet settles over the dungeon.',
  'No more cries echo in the dark.',
];

function postLooting(): void {
  let { victories_per_floor, floor: floor_id } = myEnt().data;
  if (victories_per_floor[floor_id] === MAX_FIGHTS_PER_FLOOR) {
    msgPush('note', `[c=enemies]${QUIET_LINES[randInt(QUIET_LINES.length)]}[/c]`);
    if (!onetime_post_loot_hint) {
      onetime_post_loot_hint = true;
      dialogPush({
        instant: true,
        text: 'You\'ve won enough battles on this floor that your foes are now afraid of you.' +
          '  The danger of random encounters is greatly reduced.' +
          '\n\nIf you wish to engage in a random fight at any time,' +
          ' press [c=cyansh]G[/c] or [c=cyansh]RIGHT STICK[/c].',
        buttons: [{
          label: 'OKAY',
        }]
      });
    }
  }
}

export function takeMonsterEgg(char_idx: number, loot: LootInfo): void {
  let { party } = myEnt().data;
  let mondef = monsterById(loot.monid);
  if (loot.monid.includes('boss')) {
    mondef = monsterByLevelAndElem(loot.level, loot.elem);
  }
  let char: CharData = {
    name: mondef.name,
    char_type: mondef.id,
    hp: 0,
    hp_max: 0,
    sp: 0,
    sp_max: 0,
    xp: xpToLevel(loot.level) || 0,
    level: loot.level,
    elems: elemsForLoot(loot),
    unhatched: true,
  };
  applyCharStats(char);
  party[char_idx] = char;
  postLooting();
}

export function awardLoot(loot: LootInfo): void {
  awarding_loot = loot;
  let has_empty = false;
  let { party } = myEnt().data;

  function doReplaceFinish(char_idx: number): void {
    takeMonsterEgg(char_idx, loot);
  }

  function doReplacePrompt(char_idx: number): void {
    awarding_loot = loot; // keep display up
    let char = party[char_idx]!;
    let bs = battleStatsFromCharacter(char);
    dialogPush({
      instant: true,
      text: `Replace your unhatched [c=cyansh]LEVEL ${char.level}[/c] ${ELEMENT_NAMES[bs.elem]} [c=cyansh]EGG[/c]` +
        ` with a [c=cyansh]LEVEL ${loot.level}[/c] ${ELEMENT_NAMES[loot.elem]} [c=cyansh]EGG[/c]?`,
      buttons: [{
        sound: 'egg_take',
        label: 'YES',
        cb: function () {
          awarding_loot = null;
          doReplaceFinish(char_idx);
        }
      }, {
        label: 'NO',
        cb: function () {
          awardLoot(loot);
        }
      }],
    });
  }

  function doEatFinsh(char_idx: number): void {
    playSound('egg_eat');
    let char = party[char_idx];
    assert(char);
    let gained = [];
    let check_xp = xpToLevel(loot.level + 1);
    if (check_xp === undefined) {
      assert(loot.level >= MAX_LEVEL);
      check_xp = xpToLevel(MAX_LEVEL)!;
    }
    let delta_xp = 0;
    if (char.xp < check_xp) {
      delta_xp = 1;
      char.xp += delta_xp;
      myEnt().data.total_xp += delta_xp;
      gained.push(`+${delta_xp} [c=cyanish]XP[/c]`);
    }

    char.hp = min(char.hp + 2 * loot.level, char.hp_max);

    let delta_elems = [0, 0, 0, 0];
    let room_to_grow = maxElementalAffinity(max(char.level, loot.level)) - char.elems[loot.elem];
    let elems_order = [];
    if (room_to_grow > 0) {
      room_to_grow = min(room_to_grow, 3);
      delta_elems[loot.elem] = room_to_grow;
      elems_order.push(loot.elem);
      --room_to_grow;
      if (room_to_grow) {
        if (char.elems[loot.elem ^ 1]) {
          delta_elems[loot.elem ^ 1] = -1;
          elems_order.push(loot.elem ^ 1);
        }
        --room_to_grow;
      }
      if (room_to_grow) {
        let target = (loot.elem + 2) % 4;
        if (randInt(2)) {
          target ^= 1;
        }
        if (char.elems[target]) {
          delta_elems[target] = -1;
          elems_order.push(target);
        }
      }
    }
    let new_milestone: Milestone | null = null;
    for (let ii = 0; ii < elems_order.length; ++ii) {
      let elem = elems_order[ii];
      let oldv = char.elems[elem];
      char.elems[elem] += delta_elems[elem];
      let newv = char.elems[elem];
      if (floor(newv/3) > floor(oldv/3)) {
        new_milestone = MILESTONES[elem][floor(newv/3)];
      }
      if (delta_elems[elem] > 0) {
        gained.push(`+${delta_elems[elem]}&nbsp;${ELEMENT_NAMES[elem]}`);
      } else if (delta_elems[elem] < 0) {
        gained.push(`[c=magenta]${delta_elems[elem]}[/c]&nbsp;${ELEMENT_NAMES[elem]}`);
      }
    }

    let msg = gained.join(', ');

    if (new_milestone) {
      msg += `\n[c=magenta]Unlocked[/c] ${milestoneOneline(new_milestone)}`;
    }

    if (char.level < MAX_LEVEL) {
      if (char.xp >= xpToLevel(char.level + 1)!) {
        msg += `\n${char.name} can [c=cyansh]gain a level[/c] by visiting the [c=cyansh]Training Hall[/c]!`;
      }
    }

    msgPush('loot', `[c=cyansh]${char.name}[/c]: ${msg}`);
    postLooting();
  }

  function doEat(char_idx: number): void {
    let char = party[char_idx];
    assert(char);
    let check_xp = xpToLevel(loot.level + 1);
    if (check_xp === undefined) {
      assert(loot.level >= MAX_LEVEL);
      check_xp = xpToLevel(MAX_LEVEL)!;
    }
    let can_get_xp = char.xp < check_xp;
    let max_affinity = maxElementalAffinity(max(char.level, loot.level));
    let can_get_elem = char.elems[loot.elem] < max_affinity;
    let dlg: Omit<DialogParam, 'text'> = {
      instant: true,
      buttons: [{
        label: 'YES',
        sound: null,
        cb: function () {
          awarding_loot = null;
          doEatFinsh(char_idx);
        },
      }, {
        label: 'NO',
        cb: function () {
          awardLoot(loot);
        },
      }],
    };
    if (can_get_xp && can_get_elem) {
      doEatFinsh(char_idx);
    } else if (!can_get_xp && !can_get_elem) {
      playSound('button_click');
      awarding_loot = loot; // keep display up
      dialogPush({
        instant: true,
        text: `${char.name}'s XP ([c=cyansh]${char.xp}[/c])` +
          ` is already at or above the max for Level ${loot.level} ([c=cyansh]${check_xp}[/c]).` +
          `${char.name}'s ${ELEMENT_NAMES[loot.elem]} (${char.elems[loot.elem]})` +
          ` is already at or above the max for Level ${max(loot.level, char.level)} (${max_affinity}).` +
          '\n\n' +
          '\nEating this will do nothing.',
        buttons: [{
          label: 'OKAY',
          cb: function () {
            awardLoot(loot);
          }
        }],
      });
    } else if (!can_get_elem) {
      playSound('button_click');
      awarding_loot = loot; // keep display up
      dialogPush({
        ...dlg,
        text: `${char.name}'s ${ELEMENT_NAMES[loot.elem]} (${char.elems[loot.elem]})` +
          ` is already at or above the max for Level ${max(loot.level, char.level)} (${max_affinity}).` +
          '\nEating this will still provide [c=cyansh]XP[/c].\n\nEat anyway?',
      });
    } else if (!can_get_xp) {
      playSound('button_click');
      awarding_loot = loot; // keep display up
      dialogPush({
        ...dlg,
        text: `${char.name}'s XP ([c=cyansh]${char.xp}[/c])` +
          ` is already at or above the max for Level ${loot.level} ([c=cyansh]${check_xp}[/c]).` +
          '\nTo gain XP, find eggs of higher level monsters.' +
          `\nEating this will still provide ${ELEMENT_NAMES[loot.elem]}.\n\nEat anyway?`,
      });
    }
  }

  for (let ii = 0; ii < party.length; ++ii) {
    if (!party[ii]) {
      has_empty = true;
    }
  }
  chooseCharacter(
    'CHOOSE SOMEONE TO EAT THE EGG OR\n' +
    `${has_empty ? '[c=magenta]EMPTY SLOT[/c] TO KEEP.' : '[c=dead]DEAD CHAR[/c] TO REPLACE.'}`,
    function (char_idx) {
      awarding_loot = null;
      let char = party[char_idx];
      if (char_idx === party.length) {
        // discard
        playSound('egg_discard');
      } else if (!char || !char.hp) {
        playSound('egg_take');
        doReplaceFinish(char_idx);
      } else if (char.unhatched) {
        playSound('button_click');
        doReplacePrompt(char_idx);
      } else {
        doEat(char_idx);
      }
    }
  );
  choose_character_can_cancel = false;
  choose_character_include_empty = true;
}

let move_orig_chars: (CharData | null)[];
function moveCharacterCancel(): void {
  moving_character = null;
  myEnt().data.party = move_orig_chars;
}

function moveCharacter(char_idx: number): void {
  if (char_idx === 0) {
    statusPush('The HERO must stay at the head of the party');
    return;
  }
  let { party } = myEnt().data;
  move_orig_chars = party.slice(0);
  moving_character = { idx: char_idx };
  let char = party[char_idx];
  if (!char) {
    statusPush('Please select a character');
    return;
  }
  chooseCharacter('SWAP WHERE?', function (new_char_idx) {
    playSound('button_click');
    moving_character = null;
    if (new_char_idx === 0) {
      statusPush('The HERO must stay at the head of the party');
    } else if (new_char_idx === party.length) {
      if (!char.hp) {
        party[party.indexOf(char)] = null;
      } else {
        moving_character = { idx: char_idx }; // keep party view open
        let name = `${char.name} ` +
            `(#${char_idx + 1}, ${char.xp} XP, level ${char.level})`;
        if (char.unhatched) {
          let bs = battleStatsFromCharacter(char);
          name = `Unhatched L${char.level} ${ELEMENT_NAMES[bs.elem]} Egg`;
        }
        dialogPush({
          instant: true,
          text: `Are you sure you wish to remove [c=cyansh]${name}[/c] from the party?\n\nThis cannot be undone.`,
          buttons: [{
            sound: 'escape',
            label: 'YES, REMOVE FROM PARTY',
            cb: function () {
              party[party.indexOf(char)] = null;
              moving_character = null;
            },
          }, {
            label: 'NO, KEEP IN PARTY',
            cb: function () {
              moving_character = null;
            }
          }],
        });
      }
    } else if (party[new_char_idx] !== char) {
      let old_idx = party.indexOf(char);
      party[old_idx] = party[new_char_idx];
      party[new_char_idx] = char;
    }
  });
  choose_character_include_empty = true;
  choose_character_skip_first = true;
  choose_character_no_expand = true;
}

let did_danger_warning = MODE_DEVELOPMENT;

const MESSAGE_LOG_RECT = {
  x: 5,
  y: 144,
  w: 214,
  h: 53,
};

function playCrawl(): void {
  profilerStartFunc();

  if (!controller.canRun()) {
    return profilerStopFunc();
  }

  let me = myEnt();
  const is_dead = !me.isAlive();
  // if (!controller.hasMoveBlocker() && is_dead) {
  //   controller.setMoveBlocker(moveBlockDead);
  // }
  if (!uiActionCurrent() && !dialogActive() && is_dead) {
    deadOpen(false);
  }

  let down = {
    menu: 0,
  };
  type ValidKeys = keyof typeof down;
  let up_edge: Record<ValidKeys, number> = {
    menu: 0,
  };
  let did_up_edge = false;

  let dt = getScaledFrameDt();

  if ((dialogMoveLocked() || uiActionCurrent()) && mapViewActive()) {
    mapViewSetActive(false);
  }
  const frame_map_view = mapViewActive();
  const frame_modal_message = modal_message;

  spotSetNavtype(uiActionCurrent()?.spot_simple_nav ?
    SPOT_NAVTYPE_SIMPLE : SPOT_NAVTYPE_EXTENDED);

  const is_fullscreen_ui = uiActionCurrent()?.is_fullscreen_ui;
  let dialog_viewport = {
    ...DIALOG_RECT,
    z: Z.STATUS,
    pad_top: 8,
    pad_bottom: 4,
    pad_bottom_with_buttons: 4,
    pad_lr: 8,
  };
  if (is_fullscreen_ui || frame_map_view) {
    // dialog_viewport.x = 0;
    // dialog_viewport.w = game_width;
    // dialog_viewport.y = 0;
    // dialog_viewport.h = game_height - 3;
    dialog_viewport.z = Z.MODAL + 100;
  }
  dialogRun(dt, dialog_viewport, false);

  const build_mode = buildModeActive();
  let locked_dialog = dialogMoveLocked();
  const overlay_menu_up = uiActionCurrent()?.is_overlay_menu || Boolean(choose_character_cb) || false;
  let minimap_display_h = build_mode ? MOVE_BUTTON_W : MINIMAP_H;
  let show_compass = !build_mode && DO_COMPASS;
  let compass_h = show_compass ? 11 : 0;

  if (build_mode && !controller.ignoreGameplay()) {
    let build_y = 2 + minimap_display_h + 2;
    crawlerBuildModeUI({
      x: game_width - 80,
      y: build_y,
      w: 80 - 2,
      h: MOVE_BUTTONS_Y0 - build_y - 2,
      map_view: frame_map_view,
    });
  }

  if (engine.DEBUG) {
    texturesDelayStreamingPostLoad();
  }

  let button_x0: number;
  let button_y0: number;

  let disabled = controller.hasMoveBlocker() || locked_dialog;

  function crawlerButton(
    rx: number, ry: number,
    frame: number,
    // label_key: TextKey,
    key: ValidKeys,
    actions: ActionKey[],
    toggled_down?: boolean,
    tooltip?: string,
    double_bind?: [ActionKey, ActionKey],
  ): void {
    let z = Z.UI;
    let no_visible_ui = frame_map_view;
    let my_disabled = disabled;
    if (key === 'menu') {
      no_visible_ui = !(frame_map_view || overlay_menu_up);
      if (frame_map_view) {
        z = Z.MAP + 1;
      } else if (pauseMenuActive()) {
        z = Z.MODAL + 1;
      } else {
        z = Z.MENUBUTTON;
      }
      if ((overlay_menu_up || is_fullscreen_ui) && !toggled_down) {
        my_disabled = true;
        no_visible_ui = true;
      }
    } else {
      if (overlay_menu_up && toggled_down) {
        no_visible_ui = true;
      } else {
        my_disabled = my_disabled || overlay_menu_up;
      }
    }

    let xx = button_x0 + (MOVE_BUTTON_W + MOVE_BUTTON_XPAD) * rx;
    let yy = button_y0 + (MOVE_BUTTON_H + MOVE_BUTTON_YPAD) * ry;
    // font.draw({
    //   style: style_text,
    //   x: button_x0 + (BUTTON_W + 2) * rx,
    //   y: button_y0 + (BUTTON_H + 2) * ry,
    //   z: z + 1,
    //   w: BUTTON_W, h: BUTTON_H,
    //   align: ALIGN.HVCENTERFIT | ALIGN.HWRAP,
    //   text: label,
    // });
    let ret = crawlerOnScreenButton({
      x: xx,
      y: yy,
      z,
      w: MOVE_BUTTON_W, h: MOVE_BUTTON_H,
      frame,
      actions,
      no_visible_ui,
      do_up_edge: true,
      disabled: my_disabled,
      button_sprites: useNoText() ?
        toggled_down ? button_sprites_notext_down : button_sprites_notext :
        toggled_down ? button_sprites_down : button_sprites,
      is_movement: false,
      show_hotkeys: false,
      key,
    });
    // down_edge[key] += ret.down_edge;
    down[key] += ret.down;
    if (ret.up_edge && !did_up_edge) {
      did_up_edge = true;
      up_edge[key] += ret.up_edge;
    }
  }


  // Escape / open/close menu button - *before* pauseMenu()
  button_x0 = game_width - MOVE_BUTTON_W - 3;
  button_y0 = 3;
  let menu_up = frame_map_view || build_mode || overlay_menu_up;
  let menu_actions: ActionKey[] = ['menu'];
  if (menu_up) {
    menu_actions.push('cancel');
  }
  crawlerButton(0, 0, menu_up ? 10 : 6,
    'menu', menu_actions, pauseMenuActive());

  uiActionTick(dt);

  // Note: moved earlier so player motion doesn't interrupt it
  if (!frame_map_view) {
    if (!build_mode) {
      // Do game UI/stats here
      drawStatsOverViewport();
      drawFrames();
      doEngagedEnemy();
      drawPartyList();
      // crawlerButton(2, 0, inventory_frame, 'inventory', ['inv']);
    }
    // Do modal UIs here
  } else {
    if (inputClick({ button: 2 })) {
      mapViewToggle();
    }
  }

  button_x0 = MOVE_BUTTONS_X0;
  button_y0 = MOVE_BUTTONS_Y0;

  // Check for intentional events
  // if (!build_mode) {
  //   crawlerButton(2, -3, 7, 'inventory', [KEYS.I], [PAD.X], inventory_up);
  // }
  //
  // if (up_edge.inventory) {
  //   if (cur_action) {
  //     uiActionClear();
  //   } else {
  //     inventoryOpen();
  //   }
  // }

  if (!locked_dialog && !controller.controllerIsAnimating(1) && !menu_up && !controller.hasMoveBlocker()) {
    checkForAutoEvict();
  }

  profilerStart('doPlayerMotion');
  controller.doPlayerMotion({
    dt,
    button_x0: MOVE_BUTTONS_X0,
    button_y0: MOVE_BUTTONS_Y0,
    no_visible_ui: frame_map_view || build_mode || !DO_MOVEMENT_BUTTONS,
    button_w: MOVE_BUTTON_W,
    button_sprites: useNoText() ? button_sprites_notext : button_sprites,
    disable_move: overlay_menu_up || frame_map_view,
    disable_player_impulse: Boolean(locked_dialog),
    show_buttons: !locked_dialog,
    do_debug_move: engine.defines.LEVEL_GEN || build_mode,
    show_debug: settings.show_fps ? { x: VIEWPORT_X0, y: VIEWPORT_Y0 + (build_mode ? 3 : 0) } : null,
    show_hotkeys: false,
    but_allow_rotate: false,
  });
  profilerStop();

  button_x0 = MOVE_BUTTONS_X0;
  button_y0 = MOVE_BUTTONS_Y0;

  let build_mode_allowed = engine.DEBUG || chatUI().getAccessObj().access?.sysadmin;
  if (build_mode_allowed) {
    if (actionEdge('build_mode')) {
      if (!netSubs().loggedIn()) {
        modalDialog({
          text: 'Cannot enter build mode - not logged in',
          buttons: { ok: null },
        });
      } else if (!build_mode_allowed) {
        modalDialog({
          text: 'Cannot enter build mode - access denied',
          buttons: { ok: null },
        });
      } else {
        crawlerBuildModeActivate(!build_mode);
        if (crawlerCommWant()) {
          return profilerStopFunc();
        }
        uiActionClear();
      }
    }
  }

  let hudbutton_y = 77;
  if (frame_modal_message) {
    let x = 190;
    let y = hudbutton_y - 2;
    let w = 126;
    let h = 60;
    let z = Z.MODALMSG;
    drawBox({
      x, y, z, w, h,
    }, autoAtlas('pixely', 'panel2'));
    z++;
    markdownAuto({
      x: x, y, z, w, h,
      font_style: style_cyan,
      text: frame_modal_message + (choose_character_can_cancel ? '\n\n&nbsp;' : ''),
      align: ALIGN.HVCENTER | ALIGN.HWRAP,
    });
    if (choose_character_can_cancel) {
      if (buttonText({
        x: x + 22, y: y + floor(h * 3/5), z, w: w - 22*2,
        text: fmthotkey({ key: 'MENU_CANCEL', actions: ['cancel'] }),
        hotactions: ['cancel', 'party', 'order'],
        pad_focusable: false,
        markdown: true,
      })) {
        choose_character_cb = null;
        modal_message = null;
        if (moving_character) {
          moveCharacterCancel();
        }
      }
    }
  }
  if (awarding_loot) {
    {
      let w = 112;
      let h = 64;
      autoAtlas('ui', `egg-${awarding_loot.elem}`).draw({
        x: VIEWPORT_X0 + (render_width - w) /2,
        y: VIEWPORT_Y0 + render_height - h - 4,
        w, h,
      });
    }
    markdownAuto({
      ...MESSAGE_LOG_RECT,
      font_style: style_white_shadow,
      text: `The defeated foe left behind a [c=cyansh]LEVEL ${awarding_loot.level}[/c]` +
        ` ${ELEMENT_NAMES[awarding_loot.elem]} egg.\nEating it would grant +1 XP,` +
        `\n+3 ${ELEMENT_NAMES[awarding_loot.elem]},` +
        ` -1 ${ELEMENT_NAMES[awarding_loot.elem ^ 1]}` +
        ' and -1 to another element.',
      align: ALIGN.HVCENTER | ALIGN.HWRAP,
    });
  }

  let hudbutton_x = 256;
  let hudbutton_w = 59;
  function hudButton(label: string, action: ActionKey): boolean {
    let ret = false;
    if (buttonText({
      x: hudbutton_x,
      y: hudbutton_y,
      w: hudbutton_w,
      text: label,
      hotaction: action,
      markdown: true,
    })) {
      ret = true;
    }
    hudbutton_y += FONT_HEIGHT;
    return ret;
  }
  if (!build_mode && !frame_map_view && !dialogActive()) {
    dangerBar();
  }
  if (!overlay_menu_up && !build_mode && !frame_map_view) {
    msgRender({
      x: 5,
      y: 141,
      w: 214,
      h: game_height - 141 - 3,
    });
    if (hudButton(fmthotkey({ key: 'MENU_PARTY', action: 'party' }), 'party')) {
      chooseCharacter('SELECT A CHARACTER', function (char_idx) {
        playSound('button_click');
        viewCharacter(char_idx);
      });
    }
    if (hudButton(fmthotkey({ key: 'MENU_ORDER', action: 'order' }), 'order')) {
      chooseCharacter('SELECT A CHARACTER', function (char_idx) {
        playSound('button_click');
        moveCharacter(char_idx);
      });
      choose_character_skip_first = true;
      choose_character_no_expand = true;
    }
    if (hudButton(fmthotkey({ key: 'MENU_ITEMS', action: 'items' }), 'items')) {
      inventoryOpen();
    }
    if (hudButton(fmthotkey({ key: 'MENU_MAP', action: 'map' }), 'map')) {
      mapViewToggle();
    }
    if (hudButton(fmthotkey({ key: 'MENU_MENU', action: 'menu' }), 'menu')) {
      up_edge.menu++;
    }

    hudbutton_x = 222;
    hudbutton_w = 10;
    hudbutton_y = 186;
    if (hudButton('[c=hotkey]G[/c]', 'danger')) {
      if (floorIsTown()) {
        statusPush('There are no monsters to fight here.');
      } else {
        if (did_danger_warning) {
          combatStart('default');
        } else {
          did_danger_warning = true;
          dialog('danger');
        }
      }
    }
  }

  if (up_edge.menu) {
    if (menu_up) {
      if (build_mode && mapViewActive()) {
        mapViewSetActive(false);
        // but stay in build mode
      } else if (build_mode) {
        crawlerBuildModeActivate(false);
      } else if (uiActionCurrent()?.esc_cancels) {
        uiActionClear();
      } else {
        // close everything
        mapViewSetActive(false);
        // inventory_up = false;
      }
      if (pauseMenuActive()) {
        uiActionClear();
      }
    } else {
      pauseMenuOpen(false);
    }
  }

  if (!overlay_menu_up && actionEdge('map')) {
    playSound('button_click');
    mapViewToggle();
  }
  let game_state = crawlerGameState();
  let script_api = crawlerScriptAPI();
  if (frame_map_view) {
    if (engine.defines.LEVEL_GEN) {
      if (levelGenTest(game_state)) {
        controller.initPosFromLevelDebug();
      }
    }
    crawlerMapViewDraw({
      game_state,
      x: 0,
      y: 0,
      w: game_width,
      h: game_height,
      step_size: FULLMAP_STEP_SIZE,
      tile_size: FULLMAP_TILE_SIZE,
      compass_x: floor((game_width - MINIMAP_W)/2),
      compass_y: 2,
      compass_w: 0,
      compass_h: 0, // note: compass ignored, compass_h = 0
      z: Z.MAP,
      level_gen_test: engine.defines.LEVEL_GEN,
      script_api,
      button_disabled: overlay_menu_up,
    });
  } else if (!moving_character && !awarding_loot) {
    crawlerMapViewDraw({
      game_state,
      x: MINIMAP_X,
      y: build_mode ? 2 : MINIMAP_Y,
      w: MINIMAP_W,
      h: minimap_display_h,
      step_size: MINIMAP_STEP_SIZE,
      tile_size: MINIMAP_TILE_SIZE,
      compass_x: COMPASS_X,
      compass_y: COMPASS_Y,
      compass_w: 0,
      compass_h,
      z: Z.MAP,
      level_gen_test: false,
      script_api,
      button_disabled: overlay_menu_up,
      style_map_name_override: null,
    });
  }

  statusTick({
    ...dialog_viewport,
    x: dialog_viewport.x + 6,
    w: dialog_viewport.w - 6*2,
    z: overlay_menu_up ? Z.MODAL + 100 : Z.STATUS,
    pad_bottom: 8,
  });

  profilerStopFunc();
}

let last_tex_load_count = 0;

let did_debug = false;

export function play(dt: number): void {
  profilerStartFunc();
  let game_state = crawlerGameState();
  if (crawlerCommWant()) {
    // Must have been disconnected?
    crawlerCommStart();
    return profilerStopFunc();
  }
  profilerStart('top');

  doRepalette();

  if (!did_debug) {
    did_debug = true;
    if (engine.debugDefineIsSet('COMBAT')) {
      combatStart('default');
    }
    if (engine.debugDefineIsSet('DIALOG')) {
      dialog('danger');
    }
    if (engine.debugDefineIsSet('PARTY')) {
      viewCharacter(0);
    }
    if (engine.debugDefineIsSet('INV')) {
      inventoryOpen();
    }
    if (engine.debugDefineIsSet('LOOT')) {
      awardLoot({
        level: 1,
        elem: randInt(4),
        monid: 'normal1',
      });
    }
  }

  if (engine.DEBUG) {
    let tex_load_count = textureLoadCount();
    if (tex_load_count || last_tex_load_count) {
      let stat = statusSet('texload', `${tex_load_count} textures loading...`);
      if (!tex_load_count) {
        stat.fade();
      }
    }
    last_tex_load_count = tex_load_count;
  }

  screen_shake = 0;

  let overlay_menu_up = Boolean(uiActionCurrent()?.is_overlay_menu || dialogMoveLocked());
  // const is_fullscreen_ui = uiActionCurrent()?.is_fullscreen_ui;

  musicManager(game_state.level?.props.music as MusicKey || null); // || 'default_music'
  crawlerPlayTopOfFrame(overlay_menu_up, false);
  if (mapViewActive()) {
    spotSuppressPad();
  }

  profilerStopStart('mid');

  // if (keyDownEdge(KEYS.F)) {
  //   settingsSet('filter', 1 - settings.filter);
  // }
  // if (keyDownEdge(KEYS.G)) {
  //   const types = ['instant', 'instantblend', 'queued', 'queued2'];
  //   let type_idx = types.indexOf(controller.getControllerType());
  //   type_idx = (type_idx + (shiftDown() ? -1 : 1) + types.length) % types.length;
  //   controller.setControllerType(types[type_idx]);
  //   statusPush(`Controller: ${types[type_idx]}`);
  // }
  if (keyDownEdge(KEYS.F)) {
    repaletteToggle();
  }

  profilerStopStart('playCrawl');
  playCrawl();

  profilerStopStart('render');
  if (0) {
    let shear = clamp(mousePos()[0]/game_width* 2 - 1, -1, 1);
    renderViewportShear(shear);
    font.draw({
      x: 100, y: 100,
      z: 1000,
      text: `${shear}`,
    });
  } else {
    renderViewportShear(-0.2); // Game preference
  }

  renderSet3DOffset(calcAttackCameraOffs());
  renderSetScreenShake(screen_shake);
  crawlerPrepAndRenderFrame({
    is_last_viewport: true,
    is_main_viewport: true,
  });

  if (!buildModeActive() && game_state.floor_id >= 0 && !CRAWLER_TURN_BASED) {
    let script_api = crawlerScriptAPI();
    script_api.is_visited = true; // Always visited for AI
    aiDoFloor({
      floor_id: game_state.floor_id,
      game_state,
      entity_manager: entityManager(),
      defines: engine.defines,
      ai_pause: Boolean(settings.ai_pause || engine.defines.LEVEL_GEN || overlay_menu_up),
      script_api,
      distance_limit: Infinity,
      payload: {
        reason: 'realtime',
      },
    });
  }

  crawlerPlayBottomOfFrame();

  profilerStop();
  profilerStopFunc();
}

export function returnToPlay(): void {
  engine.setState(play);
}

// post-move
function onEnterCell(pos: Vec2): void {
  if (buildModeActive()) {
    return;
  }

  let level = crawlerGameState().level;
  let cell = level?.getCell(pos[0], pos[1]);
  let target_is_anything = cell && (cell.desc.auto_evict ||
    cell.props && !empty(cell.props) ||
    cell.events && cell.events.length
  );

  let autosave_ok = !target_is_anything;
  if (!target_is_anything && !floorIsTown()) {
    let { danger } = myEnt().data;
    if (danger > 1) {
      if (random() > 0.5) {
        autosave_ok = false;
        combatStart('default');
        crawlerController().cancelQueuedMoves(false);
      }
    }
  }
  if (autosave_ok && autosave_countdown < 0) {
    autosave();
  }
}

function onPlayerMove(old_pos: Vec2, new_pos: Vec2): void {
  if (buildModeActive()) {
    return;
  }
  // let game_state = crawlerGameState();
  // aiOnPlayerMoved(game_state, myEnt(), old_pos, new_pos,
  //   settings.ai_pause || engine.defines.LEVEL_GEN, script_api);
  let level = crawlerGameState().level;
  // let cell = level?.getCell(new_pos[0], new_pos[1]);
  // let target_is_event = cell && cell.props && cell.props.noai;
  let cell = level?.getCell(old_pos[0], old_pos[1]);
  let source_is_autoevict = cell && cell.desc.auto_evict;

  if (source_is_autoevict) {
    // no AI ticking, etc
  } else {
    msgPush('step', '&nbsp;');
    // msgClear('combat');
    // msgClear('loot');
    let danger_delta = floorIsTown() ? -0.1 : 0.05 * (0.5 + random() * 0.5);
    let { data } = myEnt();
    let { victories_per_floor, floor: floor_id } = data;
    if (victories_per_floor[floor_id] && victories_per_floor[floor_id] >= MAX_FIGHTS_PER_FLOOR) {
      danger_delta *= 0.08;
    }
    data.danger = clamp(data.danger + danger_delta, 0, 1.1);
    crawlerTurnBasedMovePreStart();
    --autosave_countdown;
  }
}

function onInitPos(): void {
  // autoAttackCancel();
}

function playInitShared(online: boolean): void {
  controller = crawlerController();

  // controller.setOnTurnStart(onTurnStart);
  controller.setOnPlayerMove(onPlayerMove);
  controller.setOnEnterCell(onEnterCell);
  controller.setOnInitPos(onInitPos);

  uiActionClear();
  msgClear();
}


function playOfflineLoading(): void {
  // TODO
}

function playInitOffline(): void {
  playInitShared(false);
}

function playInitEarly(room: ClientChannelWorker): void {
  // let room_public_data = room.getChannelData('public') as { seed: string };
  // game_state.setSeed(room_public_data.seed);

  playInitShared(true);
}

export function restartFromLastSave(): void {
  crawlerPlayWantMode('recent');
  crawlerPlayInitOffline();
}

settingsRegister({
  ai_pause: {
    access_show: CRAWLER_IS_ONLINE ? ['sysadmin'] : undefined,
    default_value: 0,
    type: cmd_parse.TYPE_INT,
    range: [0, 1],
  },
  depixel: {
    is_toggle: true,
    default_value: 0,
    type: cmd_parse.TYPE_INT,
    range: [0, 1],
    on_change: function (is_startup: boolean): void {
      if (!is_startup) {
        applyAtlasSwaps(); // eslint-disable-line @typescript-eslint/no-use-before-define
      }
    },
  },
  palchoice: {
    default_value: 0,
    type: cmd_parse.TYPE_INT,
  },
});

cmd_parse.register({
  cmd: 'save',
  help: 'Immediately trigger an auto-save',
  func: function (str, resp_func) {
    crawlerSaveGame('auto');
    if (engine.DEBUG) {
      statusPush('Auto-saved.').fade();
    }
    resp_func();
  },
});

function applyAtlasSwaps(): void {
  let suffix = settings.depixel ? '-depixel' : '';
  [
    'demo',
    'utumno',
  ].forEach(function (base_name) {
    autoAtlasSwap(base_name, `${base_name}${suffix}`);
  });
}

function levelSolid(level: CrawlerLevel, x: number, y: number): boolean {
  return !level.getCell(x, y)?.desc.open_move;
}

function posIsEmpty(x: number, y: number): boolean {
  let game_state = crawlerGameState();
  let level = game_state.level!;
  if (levelSolid(level, x, y)) {
    return false;
  }
  if (entitiesAt([x, y], game_state.floor_id, true).length) {
    return false;
  }
  let cell = level.getCell(x, y);
  assert(cell);
  if (cell.events) {
    for (let ii = 0; ii < cell.events.length; ++ii) {
      // let event = cell.events[ii];
      // if (event.id === 'teleporter' || event.id === 'shop') {
      //   return false;
      // }
    }
  }
  return true;
}

function findEmptyPos(): JSVec2 {
  let level = crawlerGameState().level!;
  let retries = 0;
  while (true) {
    let x = floor(random() * level.w);
    let y = floor(random() * level.h);
    if (posIsEmpty(x, y)) {
      return [x, y];
    }
    ++retries;
    assert(retries < 10000);
  }
}

function relocate(): void {
  let pos = findEmptyPos();
  crawlerController().teleport(pos);
}


function initLevel(cem: ClientEntityManagerInterface<Entity>, floor_id: number, level: CrawlerLevel): void {
  applyAtlasSwaps();
  if (buildModeActive()) {
    return;
  }

  let me = myEnt();
  assert.equal(me.data.floor, floor_id);

  // fixup on load
  let { party } = me.data;
  for (let ii = 0; ii < party.length; ++ii) {
    let char = party[ii];
    if (char) {
      applyCharStats(char);
    }
  }

  if (!level.getCell(me.data.pos[0], me.data.pos[1])?.desc.open_move) {
    // presumably loaded an old save game and there's now a solid cell here
    let oldx = me.data.pos[0];
    let oldy = me.data.pos[1];
    relocate();
    entityManager().actionListFlush();
    assert(oldx !== me.data.pos[0] || oldy !== me.data.pos[1]);
  }

  if (CRAWLER_EVICT_OVERLAPPING_ENTS) {
    // teleport entities overlapping me to a random nearby location (happens
    // during normal gameplay when entering on a different ladder)
    let ents = entitiesAt(me.data.pos, floor_id, true);
    ents.forEach((ent) => {
      if (ent === me) {
        return;
      }
      if (!ent.is_enemy) {
        return;
      }
      // teleport away nearby
      // find empty spot
      let pos = ent.data.pos;
      for (let ii = 1; ii < 1000; ++ii) {
        let delta = spiralPos(ii);
        let new_pos: JSVec3 = [pos[0] + delta[0], pos[1] + delta[1], pos[2]];
        let cell = level.getCell(new_pos[0], new_pos[1]);
        if (cell && cell.desc.open_move) {
          if (entitiesAt(new_pos, floor_id, true).length) {
            continue;
          }
          ent.moveTo(new_pos);
          return;
        }
      }
      assert(false); // no place to send them?!
    });
  }
  dialogReset();
}

function playActionsInit(): void {
  bindLayerRegister('non_user_bind', 20);

  actionRegister('menu');
  actionBindKB('ESC', 'menu');
  actionBindPad('START', 'menu');

  actionRegister('wait');
  // actionBindKB('Z', 'wait');
  // actionBindPad('B', 'wait');

  actionRegister('map');
  actionBindKB('M', 'map');
  actionBindKB('X', 'map');
  actionBindPad('BACK', 'map');

  if (engine.DEBUG) {
    bindKB({
      key: 'F3',
      action: 'cmd',
      cmd: 'fps',
      layer: 'non_user_bind',
    });
  }

  actionRegister('build_mode');
  actionBindKB('B', 'build_mode', 0, 'non_user_bind');

  actionRegister('items');
  actionBindKB('I', 'items');
  actionBindPad('B', 'items');

  actionRegister('party');
  actionBindKB('P', 'party');
  actionBindPad('Y', 'party');

  actionRegister('order');
  actionBindKB('O', 'order');
  actionBindPad('X', 'order');

  actionRegister('danger');
  actionBindKB('G', 'danger');
  actionBindPad('RIGHT_STICK', 'danger');

  actionRegister('viewelem');
  actionBindKB('V', 'viewelem');
  actionBindPad('Y', 'viewelem');
}

function musicDimmer(): number {
  let dim_music = uiActionCurrent()?.dim_music;
  if (typeof dim_music !== 'number' && uiActionCurrent()?.is_fullscreen_ui) {
    dim_music = 0.7;
  }
  return dim_music || 0;
}

export function playStartup(): void {
  font = uiGetFont();
  crawlerScriptAPIDummyServer(true); // No script API running on server
  let new_player_data: EntityDataClient = {
    type: 'player',
    pos: [0, 0, 0],
    town_pos: [0,0,10],
    floor: 9,
    danger: 0,
    new_egg_level: 1,
    event_count: 0,
    total_xp: 0,
    victories_per_floor: {},
    items: [{
      id: 'healpot',
      count: 3,
    }, {
      id: 'skillpot',
      count: 1,
    }],
    stats: { hp: 10, hp_max: 10 },
    party: [{
      name: 'Eggward',
      char_type: 'hero',
      hp: 10,
      hp_max: 10,
      sp: 10,
      sp_max: 10,
      xp: 0,
      level: 1,
      elems: [1, 2, 1, 1],
    // }, {
    //   name: 'Eggwene',
    //   char_type: 'healer',
    //   hp: 10,
    //   hp_max: 10,
    //   sp: 10,
    //   sp_max: 10,
    //   xp: 0,
    //   level: 1,
    //   elems: [0, 1, 0, 0],
    // }, {
    //   name: 'Eggmond',
    //   char_type: 'tank',
    //   hp: 10,
    //   hp_max: 10,
    //   sp: 10,
    //   sp_max: 10,
    //   xp: 0,
    //   level: 1,
    //   elems: [0, 0, 1, 0],
    }, null, null, null],
  };
  crawlerPlayStartup({
    // on_broadcast: onBroadcast,
    play_init_online: playInitEarly,
    play_init_offline: playInitOffline,
    turn_based_step: CRAWLER_TURN_BASED ? aiStep : undefined,
    offline_data: {
      new_player_data: new_player_data as unknown as DataObject,
      loading_state: playOfflineLoading,
    },
    play_state: play,
    on_init_level_offline: initLevel,
    on_init_level_online: initLevel,
    default_vstyle: 'town',
    allow_offline_console: engine.DEBUG,
    chat_ui_param: {
      x: 3,
      y_bottom: game_height,
      border: 2,
      scroll_grow: 2,
      cuddly_scroll: true,
    },
    chat_ui_param_build_mode: {
      x: 3,
      y_bottom: game_height,
      border: 2,
      scroll_grow: 2,
      cuddly_scroll: true,
    },
    chat_as_message_log: false,
    do_repeat_hasher: CRAWLER_TURN_BASED,
  });
  crawlerEntityClientStartupEarly();
  clientEntitiesStartup();
  crawlerRenderEntitiesStartup({
    font
  });
  crawlerRenderViewportSet({
    x: VIEWPORT_X0,
    y: VIEWPORT_Y0,
    w: render_width,
    h: render_height,
  });
  crawlerControllerTouchHotzonesAuto();
  // crawlerRenderSetUIClearColor(dawnbringer.colors[14]);

  musicStartup({
    dimmer: musicDimmer,
    base_volume: 0.4,
  });

  let button_param = {
    filter_min: gl.NEAREST,
    filter_mag: gl.NEAREST,
    ws: [26, 26, 26],
    hs: [26, 26, 26, 26],
  };
  button_sprites = {
    regular: spriteCreate({
      name: 'crawler_buttons/buttons_notext',
      ...button_param,
    }),
    down: spriteCreate({
      name: 'crawler_buttons/buttons_notext_down',
      ...button_param,
    }),
    rollover: spriteCreate({
      name: 'crawler_buttons/buttons_notext_rollover',
      ...button_param,
    }),
    disabled: spriteCreate({
      name: 'crawler_buttons/buttons_notext_disabled',
      ...button_param,
    }),
  };
  button_sprites_down = {
    regular: button_sprites.down,
    down: button_sprites.regular,
    rollover: button_sprites.rollover,
    disabled: button_sprites.disabled,
  };
  button_sprites_notext = {
    regular: spriteCreate({
      name: 'crawler_buttons/buttons_notext',
      ...button_param,
    }),
    down: spriteCreate({
      name: 'crawler_buttons/buttons_notext_down',
      ...button_param,
    }),
    rollover: spriteCreate({
      name: 'crawler_buttons/buttons_notext_rollover',
      ...button_param,
    }),
    disabled: spriteCreate({
      name: 'crawler_buttons/buttons_notext_disabled',
      ...button_param,
    }),
  };
  button_sprites_notext_down = {
    regular: button_sprites_notext.down,
    down: button_sprites_notext.regular,
    rollover: button_sprites_notext.rollover,
    disabled: button_sprites_notext.disabled,
  };

  let bar_param = {
    filter_min: gl.NEAREST,
    filter_mag: gl.NEAREST,
    ws: [2, 4, 2],
    hs: [2, 4, 2],
  };
  let healthbar_bg = spriteCreate({
    name: 'crawler_healthbar_bg',
    ...bar_param,
  });
  bar_sprites = {
    healthbar: {
      min_width: 5,
      bg: healthbar_bg,
      hp: spriteCreate({
        name: 'crawler_healthbar_hp',
        ...bar_param,
      }),
      empty: spriteCreate({
        name: 'crawler_healthbar_empty',
        ...bar_param,
      }),
    },
  };

  controllerOnBumpEntity(bumpEntityCallback);

  renderAppStartup();
  dialogStartup({
    font,
    // text_style_cb: dialogTextStyle,
    name_render_cb: dialogPortraitRender,
    style_default: style_white_shadow,
  });
  crawlerLoadData(webFSAPI());
  crawlerMapViewStartup({
    allow_pathfind: true,
    // color_rollover: dawnbringer.colors[8],
    build_mode_entity_icons: {},
    // style_map_name: fontStyle(...)
    compass_border_w: 6,
    map_in_url: true,
  });

  markdownSetColorStyle('hotkey', style_hotkey);
  markdownSetColorStyle('hotkeyw', style_hotkey_on_white);
  markdownSetColorStyle('cyan', style_cyan);
  markdownSetColorStyle('cyansh', style_buttontext);
  markdownSetColorStyle('damage', style_buttontext);
  markdownSetColorStyle('magenta', style_magenta);
  markdownSetColorStyle('dead', style_dead);
  markdownSetColorStyle('chars', style_players);
  markdownSetColorStyle('enemies', style_enemies);

  markdownSetColorStyle('fire', style_fire);
  markdownSetColorStyle('ice', style_ice);
  markdownSetColorStyle('light', style_light);
  markdownSetColorStyle('dark', style_dark);

  applyAtlasSwaps();

  // pre-load
  autoAtlas('map', 'def');
  autoAtlas('ui', 'frame');
  autoAtlas('town', 'ceiling');
  autoAtlas('dun1', 'ceiling');
  autoAtlas('portrait', 'items');
  autoAtlas('easteregg', 'cat');

  playActionsInit();
  combatStartup();

  crawlerRenderVisRadiusSet(6);
}
