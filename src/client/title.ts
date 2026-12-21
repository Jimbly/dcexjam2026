import { actionEdge } from 'glov/client/actions';
import { AnimationSequencer, animationSequencerCreate } from 'glov/client/animation';
import { autoAtlas } from 'glov/client/autoatlas';
import * as camera2d from 'glov/client/camera2d';
import { getAbilityExit, platformGetID } from 'glov/client/client_config';
import {
  DEBUG,
  debugDefineIsSet,
  setState,
} from 'glov/client/engine';
import { ALIGN } from 'glov/client/font';
import { mouseDownAnywhere } from 'glov/client/input';
import { localStorageGet, localStorageGetJSON } from 'glov/client/local_storage';
import { netSubs } from 'glov/client/net';
import { scoreAlloc, ScoreSystem } from 'glov/client/score';
import { scoresDraw } from 'glov/client/score_ui';
import { SPOT_NAVTYPE_EXTENDED, spotSetNavtype } from 'glov/client/spot';
import { active as transitionActive } from 'glov/client/transition';
import {
  buttonText,
  drawRect,
  modalDialog,
  panel,
  print,
  uiButtonHeight,
  uiButtonWidth,
  uiGetFont,
  uiTextHeight,
} from 'glov/client/ui';
import * as urlhash from 'glov/client/urlhash';

export const DEMO_AUTO_START = debugDefineIsSet('CHARCREATE') || false; // moraff demo

import { createAccountUI } from './account_ui';
import { myEnt } from './client_entities';
import {
  crawlerCommStart,
  crawlerCommStartup,
  crawlerCommWant,
} from './crawler_comm';
import {
  crawlerCurSavePlayTime,
  crawlerPlayWantMode,
  crawlerPlayWantNewGame,
  myEntFromSavedData,
  SavedGameData,
} from './crawler_play';
import { keyGet } from './dialog_data';
import { EntityDataClient } from './entity_game_client';
import { game_height, game_width } from './globals';
import { chatUI, doRepalette, queueTransitionDither } from './main';
import { musicManager } from './musicmanager';
import { palette } from './palette';
import { queueTransition } from './play';
import {
  COLOR_CYAN,
  COLOR_MAGENTA,
  style_black_on_magenta,
  style_buttontext_on_cyan,
  style_cyan,
  style_magenta,
  style_white,
  style_white_shadow,
} from './styles';
import { uiActionClear, uiActionTick } from './uiaction';
import { pauseMenuOpen } from './uiaction_pause_menu';

let score_system: ScoreSystem<Score>;

const ALLOW_ONLINE = false;

const style_title = style_white_shadow;

const { max, min, round } = Math;

type AccountUI = ReturnType<typeof createAccountUI>;

let account_ui: AccountUI;

function startNewGame(slot: number): void {
  crawlerPlayWantNewGame();
  urlhash.go(`?c=local&slot=${slot}`);
  queueTransition();
}

export function showHighScores(): void {
  queueTransitionDither();
  // eslint-disable-next-line @typescript-eslint/no-use-before-define
  setState(stateHighScores);
}

type LSCEntry = {
  manual_data: SavedGameData;
  auto_data: SavedGameData;
  ent_auto: EntityDataClient | null;
  ent_manual: EntityDataClient | null;
};
let lsc: {
  entries: LSCEntry[];
  num_saves: number;
};
function localStorageCachedInit(): void {
  let num_saves = 0;
  let extra = 10;
  for (let slot = 1; extra; ++slot) {
    if (localStorageGet(`savedgame_${slot}.auto`)) {
      num_saves = slot;
      extra = 10;
    } else {
      --extra;
    }
  }

  let entries: LSCEntry[] = [];
  for (let slot = 1; slot <= num_saves; ++slot) {
    let manual_data = localStorageGetJSON<SavedGameData>(`savedgame_${slot}.manual`, { timestamp: 0 });
    let auto_data = localStorageGetJSON<SavedGameData>(`savedgame_${slot}.auto`, { timestamp: 0 });
    entries.push({
      manual_data,
      auto_data,
      ent_manual: myEntFromSavedData(manual_data) as unknown as EntityDataClient,
      ent_auto: myEntFromSavedData(auto_data) as unknown as EntityDataClient,
    });
  }

  lsc = {
    entries,
    num_saves,
  };
}

let title_anim: AnimationSequencer | null = null;
let title_alpha = {
  sub: 0,
  button: 0,
};
let inited_once = false;
let title_frame = 0;
function stateTitleInit(): void {
  if (inited_once) {
    return;
  }
  inited_once = true;
  title_anim = animationSequencerCreate();
  let t = 0;

  t = title_anim.add(t + 300, 300, (progress) => {
    title_alpha.sub = progress;
  });
  title_anim.add(t + 500, 300, (progress) => {
    title_alpha.button = progress;
  });
}

function title(dt: number): void {
  doRepalette();

  stateTitleInit();
  spotSetNavtype(SPOT_NAVTYPE_EXTENDED);

  uiActionTick(dt);

  if (title_frame === 0) {
    drawRect(0, 0, game_width, game_height, 1, palette[0]);
    queueTransitionDither(350);
    ++title_frame;
    return;
  }
  drawRect(0, 0, game_width, game_height, 1, palette[1]);
  if (title_frame === 1) {
    if (transitionActive() && !DEBUG) {
      return;
    }
    title_frame = 2;
  }

  if (title_anim && (mouseDownAnywhere() || actionEdge('accept') || DEBUG)) {
    title_anim.update(Infinity);
    title_anim = null;
  }
  if (title_anim) {
    if (!title_anim.update(dt)) {
      title_anim = null;
    // } else {
    //   eatAllInput();
    }
  }

  if (false) {
    // This is eating ENTER
    chatUI().run({
      hide: true,
    });
  }

  musicManager('title');

  let y = 40;
  if ((ALLOW_ONLINE || DEBUG) && platformGetID() !== 'sdl' && false) {
    let next_y = account_ui.showLogin({
      x: camera2d.x0() + 10,
      y: 10,
      pad: 2,
      text_w: 120,
      label_w: 80,
      style: null,
      center: false,
      button_width: uiButtonWidth(),
      font_height_small: uiTextHeight(),
    });

    y = max(next_y + 2, y);
  }

  y = 20;
  autoAtlas('ui', 'title').draw({
    x: 0, y, w: 320, h: 60,
  });
  autoAtlas('ui', 'title-bg').draw({
    x: 0, y: 0, z: 1, w: 320, h: 200,
  });

  y += 60;
  uiGetFont().draw({
    style: style_black_on_magenta,
    alpha: title_alpha.sub,
    x: 0,
    y,
    w: game_width,
    align: ALIGN.HCENTER | ALIGN.HWRAP,
    text: 'By Jimb Esser\nfor Dungeon Crawler Limited Jam 2026',
  });
  y += uiTextHeight() + 20;

  let x = 30;
  y += uiTextHeight() + 2;
  let slot_start_y = y;
  for (let ii = 0; ii < 3; ++ii) {
    let slot = ii + 1;
    let lsc_entry = lsc.entries[ii] || {};
    let manual_data = lsc_entry.manual_data || { timestamp: 0 };
    let auto_data = lsc_entry.auto_data || { timestamp: 0 };
    print(style_magenta, x, y, Z.UI, `Slot ${slot}`);
    if (buttonText({
      x, y: y + uiButtonHeight(), text: 'Load Game',
      disabled: !manual_data.timestamp && !auto_data.timestamp
    })) {
      crawlerPlayWantMode('recent');
      urlhash.go(`?c=local&slot=${slot}`);
      queueTransition();
    }
    if (buttonText({
      x, y: y + uiButtonHeight() * 2 + 2, text: 'New Game',
    })) {
      if (manual_data.timestamp || auto_data.timestamp) {
        modalDialog({
          text: 'This will overwrite your existing game.\n\nContinue?',
          buttons: {
            yes: function () {
              startNewGame(slot);
            },
            no: null,
          }
        });
      } else {
        startNewGame(slot);
      }
    }
    x += uiButtonWidth() + 8;
  }
  x = 10;
  y += uiButtonHeight() * 3 + 6;
  panel({
    x: 10, y: slot_start_y - 8,
    w: game_width - 10 * 2,
    h: y - slot_start_y + 8,
  });
  if (ALLOW_ONLINE && netSubs().loggedIn()) {
    if (buttonText({
      x, y, text: 'Online Test',
    })) {
      urlhash.go('?c=build');
    }
    y += uiButtonHeight() + 2;
  }
  if (crawlerCommWant()) {
    crawlerCommStart();
  }

  y = 172;
  let button_w = 140;
  if (buttonText({
    font_style_normal: style_buttontext_on_cyan,
    x: (game_width - button_w) / 2,
    w: button_w,
    y,
    text: 'View High Scores',
  })) {
    showHighScores();
  }

  button_w = 100;
  y = game_height - uiButtonHeight() - 2;
  if (getAbilityExit()) {
    if (buttonText({
      font_style_normal: style_buttontext_on_cyan,
      x: 2,
      w: button_w,
      y,
      sound_button: null,
      text: 'Exit to DOS',
    })) {
      window.close();
    }
  }
  if (buttonText({
    font_style_normal: style_buttontext_on_cyan,
    x: game_width - button_w - 2,
    w: button_w,
    y,
    sound_button: null,
    text: 'Settings',
  })) {
    pauseMenuOpen(true);
  }
}

export function titleInit(dt: number): void {
  account_ui = account_ui || createAccountUI();
  localStorageCachedInit();
  uiActionClear();
  setState(title);
  title(dt);

  if (DEMO_AUTO_START) {
    startNewGame(1);
  }
}

type Score = {
  victory: number;
  events: number;
  xp: number;
  seconds: number;
};

const ENCODE_EVENTS = 100;
const ENCODE_XP = 10000;
const ENCODE_SEC = 100000;
function encodeScore(score: Score): number {
  let apart = score.victory * ENCODE_EVENTS * ENCODE_XP * ENCODE_SEC;
  let bpart = min(ENCODE_EVENTS - 1, score.events) * ENCODE_XP * ENCODE_SEC;
  let cpart = min(ENCODE_XP - 1, score.xp) * ENCODE_SEC;
  let dpart = max(0, ENCODE_SEC - 1 - score.seconds);
  return apart + bpart + cpart + dpart;
}

function parseScore(value: number): Score {
  let seconds = value % ENCODE_SEC;
  value = (value - seconds) / ENCODE_SEC;
  seconds = ENCODE_SEC - 1 - seconds;
  let xp = value % ENCODE_XP;
  value = (value - xp) / ENCODE_XP;
  let events = value % ENCODE_EVENTS;
  value = (value - events) / ENCODE_EVENTS;
  let victory = value;
  return {
    victory,
    events,
    xp,
    seconds,
  };
}

export function setScore(): void {
  // if (data.cheat) {
  //   return;
  // }
  let me = myEnt();
  let { data } = me;
  let victory = keyGet('won') ? 1 : 0;

  let score: Score = {
    victory,
    events: data.event_count,
    xp: data.total_xp,
    seconds: round(crawlerCurSavePlayTime() / 1000),
  };
  score_system.setScore(0, score);
}

const SCORE_COLUMNS = [
  // widths are just proportional, scaled relative to `width` passed in
  { name: '', width: 20, align: ALIGN.HFIT | ALIGN.HRIGHT | ALIGN.VCENTER },
  { name: 'Name', width: 80, align: ALIGN.HFIT | ALIGN.VCENTER },
  { name: 'Won', width: 20 },
  { name: 'Events', width: 35 },
  { name: 'XP', width: 20 },
  { name: 'Time', width: 26, align: ALIGN.HRIGHT },
];
const style_score = style_white;
const style_me = style_cyan;
const style_header = style_magenta;
function timeformat(seconds: number): string {
  let ss = seconds % 60;
  let mm = (seconds - ss) / 60;
  return `${mm}:${ss < 10 ? '0' : ''}${ss} `;
}
function myScoreToRow(row: unknown[], score: Score): void {
  let victory;
  if (score.victory) {
    victory = 'Y';
  } else {
    victory = 'N';
  }
  row.push(victory, score.events, score.xp, timeformat(score.seconds));
}

const level_idx = 0;
export function stateHighScores(dt: number): void {
  // crawlerRenderSetUIClearColor(palette[PAL_BORDER]);
  musicManager('title');
  doRepalette();
  let W = game_width;
  let H = game_height;
  // camera2d.setAspectFixed(W, H);
  // titleDrawBG(dt);
  let font = uiGetFont();

  let y = 8;
  // let pad = 16;
  let text_height = uiTextHeight();
  let button_h = uiButtonHeight();

  font.draw({
    x: 0, w: W, y, align: ALIGN.HCENTER,
    size: text_height * 2,
    style: style_title,
    text: 'Hall of Fame',
  });

  y += text_height * 2 + 8;

  // let has_score = score_system.getScore(level_idx);

  // let button_w = 120;


  // pad = 8;
  // let x = pad;
  // let toggle_y = H - button_h - pad;
  // if (buttonImage({
  //   img: sprite_space,
  //   shrink: 16/button_h,
  //   frame: settings.volume_sound ? FRAME_SOUND_ON : FRAME_SOUND_OFF,
  //   x, y: toggle_y, h: button_h, w: button_h,
  // })) {
  //   settingsSet('volume_sound', settings.volume_sound ? 0 : 1);
  // }
  // x += button_h + pad;
  // if (buttonImage({
  //   img: sprite_space,
  //   shrink: 16/button_h,
  //   frame: settings.volume_music ? FRAME_MUSIC_ON : FRAME_MUSIC_OFF,
  //   x, y: toggle_y, h: button_h, w: button_h,
  // })) {
  //   settingsSet('volume_music', settings.volume_music ? 0 : 1);
  // }

  let hpad = 10;
  // pad = 24;
  y = scoresDraw<Score>({
    score_system: score_system,
    allow_rename: true,
    x: hpad, width: W - hpad * 2,
    y, height: H - y - 2,
    z: Z.UI,
    size: text_height,
    line_height: text_height+2,
    level_index: level_idx,
    columns: SCORE_COLUMNS,
    scoreToRow: myScoreToRow,
    style_score,
    style_me,
    style_header,
    color_line: palette[COLOR_CYAN],
    color_me_background: palette[COLOR_MAGENTA],
    rename_edit_width: (W - hpad*2) / 3,
    rename_button_offset: 0,
  });

  if (buttonText({
    x: W - hpad - 120 + 8, y: game_height - button_h - 8,
    w: 120, h: button_h,
    text: 'Return to Title',
  }) || actionEdge('cancel')) {
    urlhash.go('');
    queueTransitionDither();
    setState(titleInit);
  }

  // camera2d.push();
  // camera2d.setNormalized();
  // drawRect(0, 0, 1, 1, Z.UI - 20, [0, 0, 0, 0.5]);
  // camera2d.pop();
}

export function titleStartup(): void {
  crawlerCommStartup({
    lobby_state: titleInit,
    title_func: (value: string) => 'Egg Haven',
    chat_ui: chatUI(),
  });

  score_system = scoreAlloc({
    score_to_value: encodeScore,
    value_to_score: parseScore,
    level_defs: 1,
    score_key: 'DCEXJ26',
    ls_key: 'dcexj26',
    asc: false,
    rel: 8,
    num_names: 3,
    histogram: false,
  });
}

export function scoreSystem(): ScoreSystem<Score> {
  return score_system;
}
