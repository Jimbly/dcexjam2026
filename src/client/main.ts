/* eslint-disable n/global-require */
/* eslint @stylistic/comma-spacing:error*/
import assert from 'assert';
import { autoAtlasTextureOpts } from 'glov/client/autoatlas';
import { bindUIStartup } from 'glov/client/bind_ui';
import * as camera2d from 'glov/client/camera2d';
import { ChatUI, chatUICreate, chatUISetFontStyles } from 'glov/client/chat_ui';
import { MODE_DEVELOPMENT, platformGetID } from 'glov/client/client_config';
import { cmd_parse } from 'glov/client/cmds';
import { applyCopy, effectsQueue, registerShader } from 'glov/client/effects';
import * as engine from 'glov/client/engine';
import { environmentsInit } from 'glov/client/environments';
import { Font, fontCreate } from 'glov/client/font';
import {
  markdown_default_renderables,
  markdownImageRegisterAutoAtlas,
} from 'glov/client/markdown_renderables';
import { netInit } from 'glov/client/net';
import * as settings from 'glov/client/settings';
import { settingsPush, settingsSet } from 'glov/client/settings';
import { shaderCreate, shadersSetInternalDefines } from 'glov/client/shaders';
import { SPOT_NAVTYPE_SIMPLE, spotSetAutofocusNonPad, spotSetNavtype } from 'glov/client/spot';
import { spriteSetGet } from 'glov/client/sprite_sets';
import { Shader, Sprite, spriteCreate, spriteQueueRaw4, Texture } from 'glov/client/sprites';
import { textureBlack, textureDefaultFilters } from 'glov/client/textures';
import * as transition from 'glov/client/transition';
import { uiSetPanelColor } from 'glov/client/ui';
import * as ui from 'glov/client/ui';
import { getURLBase } from 'glov/client/urlhash';
import { v4copy, vec4 } from 'glov/common/vmath';
import { aiStartup } from './ai';
// import './client_cmds.js'; // for side effects
import { buildModeActive, crawlerBuildModeStartup } from './crawler_build_mode';
import { controllerAllowOverlapViaDoorToVacate } from './crawler_controller';
import { drawableSpriteLoadNear } from './crawler_entity_client';
import {
  crawlerRenderSetUIClearColor,
} from './crawler_play.js';
import { crawlerRenderSetLODBiasRange } from './crawler_render';
import { FONT_HEIGHT, game_height, game_width } from './globals';
import { palette, palette_packed, palette_variations } from './palette';
import { playStartup } from './play';
import { SOUND_DATA } from './sound_data';
import { style_buttontext, style_buttontext_focused, style_white, style_white_shadow } from './styles';
import { stateHighScores, titleInit, titleStartup } from './title';

const { min, round } = Math;

Z.BACKGROUND = 1;
Z.CONTROLLER_FADE = 5;
Z.SPRITES = 10;
Z.PARTICLES = 20;
Z.FRAMES = 30;
Z.CHAT = 60;
Z.UI = 100;
Z.MAP = Z.UI + 5; // also minimap
Z.FRAMES_HIGH = Z.MAP + 5;
Z.MODALMSG = Z.MAP + 10;
Z.FLOATERS = 125;
Z.DIALOG = 140;
Z.STATUS = 160;
Z.CHAT_FOCUSED = 200;
Z.FLOATERS = 250;
Z.TRANSITION_FINAL = 9900;
Z.REPALETTE = 99999;

let font_tiny: Font;

const clear_color = palette[0];

export let chat_ui: ChatUI;

export function chatUI(): ChatUI {
  return chat_ui;
}

export function tinyFont(): Font {
  return font_tiny;
}

let repalette_on = true;

export function repaletteToggle(): void {
  repalette_on = !repalette_on;
  if (repalette_on) {
    settingsSet('pixely', 3);
  } else {
    settingsSet('pixely', 2);
  }
}

let pal_override: number | null = null;
export function palOverride(idx: number | null): void {
  pal_override = idx;
}

export function doRepalette(): void {
  if (repalette_on) {
    effectsQueue(Z.REPALETTE, function () {
      applyCopy({
        shader: 'repalette',
        params: {
          param: [1, 1],
          pal_test: palette_packed,
          pal_apply: palette_variations[pal_override === null ? settings.palchoice : pal_override],
        },
      });
    });
  }
}

let shader_dither_transition: Shader;
let sprite_dither: Sprite;
const dither_uvs = vec4(0, 0, game_width / 4, game_height / 4);

function fadeDither(
  fade_time: number,
  updown: boolean,
  z: number,
  initial: Texture,
  ms_since_start: number,
  force_end: boolean
): string {
  let progress = min(ms_since_start / fade_time, 1);
  let color = vec4(1, 1, 1, 1);
  camera2d.setNormalized();

  if (updown) {
    if (progress < 0.5) {
      let alpha = (0.5 - progress) * 2;
      spriteQueueRaw4([textureBlack()],
        0, 0, 0, 1,
        1, 1, 1, 0,
        z,
        0, 1, 1, 0,
        color);
      spriteQueueRaw4([initial, sprite_dither.texs[0]],
        0, 0, 0, 1,
        1, 1, 1, 0,
        z + 0.1,
        0, 1, 1, 0,
        color, shader_dither_transition, {
          uv_scale: dither_uvs,
          dither_param: [alpha],
        });
    } else {
      let alpha = (1 - progress) * 2;
      spriteQueueRaw4([textureBlack(), sprite_dither.texs[0]],
        0, 0, 0, 1,
        1, 1, 1, 0,
        z + 0.1,
        0, 1, 1, 0,
        color, shader_dither_transition, {
          uv_scale: dither_uvs,
          dither_param: [alpha],
        });
    }
  } else {
    let alpha = 1 - progress;
    spriteQueueRaw4([initial, sprite_dither.texs[0]],
      0, 0, 0, 1,
      1, 1, 1, 0,
      z,
      0, 1, 1, 0,
      color, shader_dither_transition, {
        uv_scale: dither_uvs,
        dither_param: [alpha],
      });
  }

  if (force_end || progress === 1) {
    return transition.REMOVE;
  }
  return transition.CONTINUE;
}

const TRANSITION_TIME = 250;
export function queueTransitionDither(time?: number): void {
  if (engine.getFrameIndex() > 1) {
    transition.queue(Z.TRANSITION_FINAL, fadeDither.bind(null, time || TRANSITION_TIME, false));
  }
}

function preTickFunc(): void {
  if (buildModeActive() || !repalette_on) {
    engine.setRenderDims(0, 0);
  } else {
    engine.setRenderDims(game_width, game_height);
  }
}

export function main(): void {
  if (platformGetID() === 'discord') {
    environmentsInit([{
      name: 'discord',
      api_path: `${getURLBase()}.proxy/api/`,
    }], cmd_parse, 'discord');
  } else if (platformGetID() === 'itch') {
    // For online multiplayer:
    if (0) {
      let host = 'http://www.dashingstrike.com/crawler';
      if (MODE_DEVELOPMENT ||
        window.location.host.indexOf('staging') !== -1 ||
        window.location.host.startsWith('localhost')
      ) {
        host = 'http://staging.dashingstrike.com/crawler';
        // host = 'http://localhost:4005';
      }
      if (window.location.href.startsWith('https://')) {
        host = host.replace(/^http:/, 'https:');
      }

      environmentsInit([{
        name: 'itch',
        api_path: `${host}/api/`,
      }], cmd_parse, 'itch');
    }
  }

  if (engine.DEBUG && platformGetID() !== 'sdl') {
    netInit({
      engine,
      cmd_parse,
      auto_create_user: true,
      allow_anon: true,
    });
  }

  // Default style
  let antialias = false;
  let use_fbos = 1;
  let need_dfdxy = false;

  // @ts-expect-error truthy
  if ('dcexjam26') {
    use_fbos = 0;
    // @ts-expect-error truthy
    if (!'testing') {
      repalette_on = false;
      settingsSet('pixely', 2);
    } else {
      repalette_on = true;
      settingsSet('pixely', 3);
    }
    crawlerRenderSetLODBiasRange(-1, -1);
    settingsSet('filter', 1);
    settingsSet('entity_split', 0);
    settingsSet('entity_nosplit_use_near', 1);
    settingsSet('filter', 0);
    drawableSpriteLoadNear(false);
  // @ts-expect-error truthy
  } else if (!'AA hires pixel art') {
    need_dfdxy = true;
    antialias = true; // antialiases 3D geometry edges only
    use_fbos = 1;
    shadersSetInternalDefines({
      SSAA4X: true,
    });
    settingsSet('pixely', 0);
    settingsSet('filter', 0);
    settingsSet('entity_split', 0);
    settingsSet('entity_nosplit_use_near', 1);
  // @ts-expect-error truthy
  } else if ('AA hires HD art') {
    antialias = true; // antialiases 3D geometry edges only
    settingsSet('pixely', 0);
    settingsSet('filter', 1);
    settingsSet('entity_split', 0);
    settingsSet('entity_nosplit_use_near', 0);
    crawlerRenderSetLODBiasRange(0, 0);
    drawableSpriteLoadNear(false);
  // @ts-expect-error truthy
  } else if (!'simple lowres') {
    settingsSet('pixely', 1);
    settingsSet('filter', 0);
    settingsSet('entity_split', 0);
    settingsSet('entity_nosplit_use_near', 1);
  // @ts-expect-error truthy
  } else if (!'lowres with mipmapping') {
    // also antilias=true & use_fbos=0 is potentially useful
    crawlerRenderSetLODBiasRange(-3, -1.5);
    settingsSet('pixely', 1);
    settingsSet('filter', 2);
    settingsSet('entity_split', 0);
    settingsSet('entity_nosplit_use_near', 1);
  // @ts-expect-error truthy
  } else if (!'simple AA lowres') {
    antialias = true;
    use_fbos = 0;
    shadersSetInternalDefines({
      SSAA4X: true,
    });
    settingsSet('pixely', 1);
    settingsSet('filter', 0);
    settingsSet('entity_split', 0);
    settingsSet('entity_nosplit_use_near', 1);
  // @ts-expect-error truthy
  } else if (!'CRT filter') {
    settingsSet('pixely', 2);
    settingsSet('hybrid', 1);
    settingsSet('filter', 0);
    settingsSet('entity_split', 0);
    settingsSet('entity_nosplit_use_near', 1);
  // @ts-expect-error truthy
  } else if (!'split logic') {
    settingsSet('pixely', 1);
    settingsSet('filter', 0);
    settingsSet('entity_split', 1);
  // @ts-expect-error truthy
  } else if (!'split logic filter') {
    settingsSet('pixely', 1);
    settingsSet('filter', 1);
    settingsSet('entity_split', 1);
  }

  const font_info_04b03x1 = require('./img/font/04b03_8x1.json');
  const font_info_palanquin32 = require('./img/font/palanquin32.json');
  let pixely = settings.pixely === 2 ? 'strict' : settings.pixely ? 'on' : false;
  pixely = 'strict'; // dcexjam26
  let font_info = require('./img/font/dcexj26.json');
  // extra spacers
  font_info.char_infos.push({
    c: 2,
    xpad: 2,
  }, {
    c: 3,
    xpad: 3,
  });
  let font = { info: font_info, texture: 'font/dcexj26' };
  if (platformGetID() === 'sdl') {
    use_fbos = 1; // not working without them after a resize for some reason
  }
  settingsPush({
    'use_fbos': use_fbos, // If needed for our effects
  });

  autoAtlasTextureOpts('whitebox', { force_mipmaps: true });

  // settingsSet('show_fps', 3);
  // settingsSet('fps_graph', 1);

  if (!engine.startup({
    game_width,
    game_height,
    pixely,
    font,
    //viewport_postprocess: true, // dcexjam26
    antialias,
    znear: 5,
    zfar: 2800,
    do_borders: true,
    show_fps: false,
    pixel_perfect: 1,
    // pixel_aspect: 320/240/(320/200),
    ui_sprites: {
      ...spriteSetGet('pixely'),
      // color_set_shades: [1, 1, 1],
      buttonselected_regular: { atlas: 'pixely', name: 'buttonselected' },
      buttonselected_down: { atlas: 'pixely' },
      buttonselected_rollover: { atlas: 'pixely', name: 'buttonselected' },
      buttonselected_disabled: { atlas: 'pixely' },
    },
    ui_sounds: SOUND_DATA,
  })) {
    return;
  }
  if (!engine.webgl2) {
    let ext = gl.getExtension('OES_standard_derivatives');
    if (need_dfdxy) {
      assert(ext, 'GL_OES_standard_derivatives not supported!');
    }
  }

  font_tiny = fontCreate(font_info_04b03x1, 'font/04b03_8x1');
  let build_font = fontCreate(font_info_palanquin32, 'font/palanquin32');

  [
    'demo',
    'town',
    'dun1',
    'utumno',
  ].forEach((name) => {
    autoAtlasTextureOpts(name, {
      force_mipmaps: true,
      filter_min: gl.NEAREST_MIPMAP_NEAREST,
      filter_mag: gl.NEAREST,
    });
  });

  gl.clearColor(clear_color[0], clear_color[1], clear_color[2], clear_color[3]);
  v4copy(engine.border_clear_color, clear_color);
  v4copy(engine.border_color, clear_color);
  crawlerRenderSetUIClearColor(clear_color);

  if (settings.filter === 0) {
    textureDefaultFilters(gl.NEAREST, gl.NEAREST);
  } else if (settings.filter === 1) {
    // Actually not too bad:
    textureDefaultFilters(gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR);
  } else if (settings.filter === 2) {
    textureDefaultFilters(gl.LINEAR_MIPMAP_LINEAR, gl.NEAREST);
  }

  ui.scaleSizes(13 / 32);
  ui.setModalSizes(0, round(game_width * 0.8), round(game_height * 0.23), 0, 0);
  ui.setFontHeight(FONT_HEIGHT);
  ui.setPanelPixelScale(1);
  // ui.setTooltipWidth(800, 1);
  uiSetPanelColor([1, 1, 1, 1]);
  // scrollAreaSetPixelScale(1/2);
  // ui.uiSetFontStyleFocused(fontStyle(ui.uiGetFontStyleFocused(), {
  //   outline_width: 2.5,
  //   outline_color: dawnbringer.font_colors[8],
  // }));
  ui.setFontStyles(
    style_buttontext,
    style_buttontext_focused,
  );
  chatUISetFontStyles(style_white, style_white_shadow);

  chat_ui = chatUICreate({
    max_len: 1000,
    w: 200,
    h: 38, // 180
    outline_width: 3,
    fade_start_time: [10000, 5000],
    fade_time: [1000, 1000],
    renderables: markdown_default_renderables, // use all system renderables
  });

  markdownImageRegisterAutoAtlas('demo');
  markdownImageRegisterAutoAtlas('ui');

  spotSetNavtype(SPOT_NAVTYPE_SIMPLE);
  spotSetAutofocusNonPad(true);

  controllerAllowOverlapViaDoorToVacate(true);

  crawlerBuildModeStartup({
    font: build_font,
    button_height: 11,
    // palette_config_size: 32,
    cell_props: [
    ],
    level_props: [
      'footstep',
      'is_town',
      'level',
    ],
  });
  playStartup();

  bindUIStartup();

  registerShader('repalette', {
    fp: 'shaders/repalette.fp',
  });

  shader_dither_transition = shaderCreate('shaders/dither_transition.fp');
  sprite_dither = spriteCreate({
    name: 'dither',
    wrap_s: gl.REPEAT,
    wrap_t: gl.REPEAT,
  });

  aiStartup({
    enemy_attack_func: function () {
      return false;
    },
  });

  engine.addPreTickFunc(preTickFunc);
  if (engine.debugDefineIsSet('HISCORE')) {
    engine.setState(stateHighScores);
  } else {
    engine.setState(titleInit);
  }
  titleStartup();
}
