import { autoAtlas } from 'glov/client/autoatlas';
import { ALIGN } from 'glov/client/font';
import { markdownAuto } from 'glov/client/markdown';
import {
  buttonText,
  drawBox,
  menuUp,
  panel,
  uiButtonHeight,
  uiGetFont,
} from 'glov/client/ui';
import { myEnt } from './client_entities';
import {
  FONT_HEIGHT,
  game_height,
  game_width,
} from './globals';
import {
  battleStatsFromCharacter,
  ELEMENT_NAMES,
  readyToLevel,
  xpToLevel,
} from './mechanics';
import {
  style_buttontext,
  style_white_shadow,
} from './styles';
import {
  uiAction,
  UIAction,
  uiActionActive,
  uiActionClear,
} from './uiaction';

const { floor } = Math;

class ViewCharacterAction extends UIAction {
  char_idx: number;
  constructor(char_idx: number) {
    super();
    this.char_idx = char_idx;
  }
  select(delta: number): void {
    let { data } = myEnt();
    let { party } = data;
    do {
      this.char_idx = (this.char_idx + delta + party.length) % party.length;
    } while (!party[this.char_idx]);
  }
  tick(): void {
    let { data } = myEnt();
    let { party } = data;
    let char = party[this.char_idx];

    if (!char) {
      uiActionClear();
      return;
    }

    const BORDER_PAD = 8;
    let y = BORDER_PAD;
    let y0 = y;
    let w = game_width - BORDER_PAD * 2;
    let x = BORDER_PAD;
    let h = game_height - BORDER_PAD * 2;
    let z = Z.MODAL + 20;

    y -= 3;
    let text_w = uiGetFont().drawSizedAligned(style_white_shadow,
      x, y, z,
      FONT_HEIGHT, ALIGN.HCENTER,
      w, 0, 'CHARACTER SHEET');
    drawBox({
      x: floor(x + (w - text_w) / 2) - 5,
      y: y - 2,
      z: z - 1,
      w: text_w + 10,
      h: FONT_HEIGHT + 4,
    }, autoAtlas('pixely', 'panel2'));
    y += FONT_HEIGHT + 4;

    if (buttonText({
      x: x + 4,
      y: y0 + 4,
      w: 20,
      z,
      text: '←',
      hotactions: ['prev', 'left'],
      pad_focusable: false,
      markdown: true,
    })) {
      this.select(-1);
    }
    if (buttonText({
      x: x + w - 4 - 20,
      y: y0 + 4,
      w: 20,
      z,
      text: '→',
      hotactions: ['next', 'right'],
      pad_focusable: false,
      markdown: true,
    })) {
      this.select(-1);
    }

    if (buttonText({
      x: x + 4,
      y: y0 + h - uiButtonHeight() - 4,
      w: 80,
      z,
      text: '[c=hotkey]Esc[/c] CLOSE',
      hotactions: ['cancel', 'party'],
      pad_focusable: false,
      markdown: true,
    })) {
      uiActionClear();
    }

    const LABEL_W = floor(w/2);
    function pair(label: string, value: string | number): void {
      markdownAuto({
        x, y, z,
        w: LABEL_W,
        align: ALIGN.HRIGHT,
        font_style: style_buttontext,
        text: label,
      });
      markdownAuto({
        x: x + LABEL_W + 6, y, z,
        font_style: style_white_shadow,
        text: `${value}`,
      });
      y += FONT_HEIGHT + 1;
    }

    pair('NAME:', `${char.name} (${this.char_idx + 1})`);
    let to_level = xpToLevel(char.level + 1);
    pair('XP:', `${char.xp}${to_level ? `/${to_level}` : ' (Max Level)'}` +
      `${readyToLevel(char) ? ' (Ready to level)' : ''}`);
    pair('LEVEL:', char.level);

    let stats = battleStatsFromCharacter(char);
    pair('Health Points:', `${char.hp}/${char.hp_max}`);
    pair('Skill Points:', `${char.sp}/${char.sp_max}`);
    pair('Attack:', stats.atk);
    pair('Defense:', stats.def);
    pair('Speed Bonus:', stats.spd);
    let max_elem = char.level * 10;
    for (let ii = 0; ii < 4; ++ii) {
      pair(`${ELEMENT_NAMES[ii]} Affinity`, `${char.elems[ii]}/${max_elem}${ii === stats.elem ? ' (PRIMARY)' : ''}`);
    }

    // if (buttonText({
    //   x: x + floor(w/2 - uiButtonWidth()/2), y: y + floor(h/2), z,
    //   text: 'Respawn',
    //   auto_focus: true,
    // })) {
    //   let { party } = myEnt().data;
    //   for (let ii = 0; ii < party.length; ++ii) {
    //     let char = party[ii];
    //     if (char) {
    //       char.hp = char.hp_max;
    //     }
    //   }
    //   crawlerController().goToFloor(0, 'stairs_in', 'respawn');
    //   uiActionClear();
    // }

    panel({
      x: x,
      y: y0,
      w: w,
      h: h,
      z: z - 3,
    });

    menuUp();
  }
}
ViewCharacterAction.prototype.name = 'ViewCharacter';
ViewCharacterAction.prototype.is_overlay_menu = true;
ViewCharacterAction.prototype.is_fullscreen_ui = true;
ViewCharacterAction.prototype.dim_music = 1;

export function viewCharacter(char_idx: number): void {
  uiAction(new ViewCharacterAction(char_idx));
}

export function viewCharacterActive(): boolean {
  return uiActionActive(ViewCharacterAction);
}
