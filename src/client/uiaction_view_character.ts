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
  ELEMENT,
  ELEMENT_NAMES,
  maxElementalAffinity,
  milestoneOneline,
  MILESTONES,
  readyToLevel,
  xpToLevel,
} from './mechanics';
import {
  style_buttontext,
  style_magenta,
  style_white_shadow,
} from './styles';
import { fmthotkey } from './textutil';
import {
  uiAction,
  UIAction,
  uiActionActive,
  uiActionClear,
} from './uiaction';

const { floor } = Math;

class ViewCharacterAction extends UIAction {
  char_idx: number;
  elem_idx = 0;
  mode: 'char' | 'milestones' = 'char';
  constructor(char_idx: number) {
    super();
    this.char_idx = char_idx;
  }
  select(delta: number): void {
    if (this.mode === 'milestones') {
      this.elem_idx = (this.elem_idx + delta + 4) % 4;
      return;
    }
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
      w, 0, this.mode === 'char' ? 'CHARACTER SHEET' : 'ELEMENTAL MILESTONES');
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
      this.select(1);
    }

    if (buttonText({
      x: x + 4,
      y: y0 + h - uiButtonHeight() - 4,
      w: 80,
      z,
      text: fmthotkey({ key: this.mode === 'char' ? 'MENU_CLOSE' : 'MENU_BACK', action: 'cancel' }),
      hotactions: ['cancel', 'party', ...(this.mode === 'char' ? [] : ['viewelem'] as const)],
      pad_focusable: false,
      markdown: true,
    })) {
      if (this.mode === 'char') {
        uiActionClear();
      } else {
        this.mode = 'char';
      }
    }

    if (this.mode === 'char') {
      let vemw = 200;
      if (buttonText({
        x: x + w - 4 - vemw,
        y: y0 + h - uiButtonHeight() - 4,
        w: vemw,
        z,
        text: this.mode === 'char' ? '[c=hotkey]V[/c]iew Elemental Milestones' : '[c=hotkey]V[/c]iew Characters',
        hotactions: ['viewelem'],
        pad_focusable: false,
        markdown: true,
      })) {
        this.mode = this.mode === 'char' ? 'milestones' : 'char';
        if (this.mode === 'milestones') {
          this.elem_idx = battleStatsFromCharacter(char).elem;
        }
      }
    } else {
      markdownAuto({
        x,
        y: y0 + h - uiButtonHeight() - 4,
        h: uiButtonHeight(),
        w: w - 8,
        z,
        align: ALIGN.VCENTER | ALIGN.HRIGHT,
        font_style: style_buttontext,
        text: '[c=hotkey]←[/c] / [c=hotkey]→[/c] CYCLE ELEMENTS',
      });
    }

    let label_w = floor(w/2);
    function pair(label: string, value: string | number): void {
      markdownAuto({
        x, y, z,
        w: label_w,
        align: ALIGN.HRIGHT,
        font_style: style_buttontext,
        text: label,
      });
      markdownAuto({
        x: x + label_w + 6, y, z,
        font_style: style_white_shadow,
        text: `${value}`,
      });
      y += FONT_HEIGHT + 1;
    }
    if (this.mode === 'char') {

      let stats = battleStatsFromCharacter(char);
      if (char.unhatched) {
        markdownAuto({
          x: x + 20, y, z,
          font_style: style_white_shadow,
          w: w - 20*2,
          h: h - 40,
          align: ALIGN.HVCENTER | ALIGN.HWRAP,
          text: `This is an unhatched [c=cyansh]LEVEL ${char.level}[/c] ${ELEMENT_NAMES[stats.elem]} EGG.` +
            '\n\nVisit the [c=cyansh]HATCHERY[/c] in town to hatch it into a new friend.',
        });
      } else {

        pair('NAME:', `${char.name} (${this.char_idx + 1})`);
        let to_level = xpToLevel(char.level + 1);
        pair('XP:', `${char.xp}${to_level ? `/${to_level}` : ' (Max Level)'}` +
          `${readyToLevel(char) ? ' (READY!)' : ''}`);
        pair('LEVEL:', char.level);

        function right(text: string): void {
          markdownAuto({
            font_style: style_magenta,
            x, y, z, w: w - 8,
            align: ALIGN.HRIGHT,
            text,
          });
        }
        right(`(+1/${ELEMENT_NAMES[ELEMENT.LIGHT]})`);
        pair('Health Points:', `${char.hp}/${char.hp_max}`);
        right(`(+0.5/${ELEMENT_NAMES[ELEMENT.FIRE]})`);
        pair('Skill Points:', `${char.sp}/${char.sp_max}`);
        right(`(+1/${ELEMENT_NAMES[ELEMENT.DARK]})`);
        pair('Attack:', `${stats.atk}`);
        right(`(+1/${ELEMENT_NAMES[ELEMENT.ICE]})`);
        pair('Defense:', `${stats.def}`);
        pair('Speed Bonus:', stats.spd);
        let max_elem = maxElementalAffinity(char.level);
        for (let ii = 0; ii < 4; ++ii) {
          pair(`${ELEMENT_NAMES[ii]} Affinity`,
            `${char.elems[ii]}/${max_elem}${ii === stats.elem ? ' (PRIMARY)' : ''}`);
        }
      }
    } else {
      let elem = this.elem_idx;
      markdownAuto({
        x, y, z, w,
        align: ALIGN.HCENTER,
        text: `${ELEMENT_NAMES[elem]} Affinity Milestones`,
      });
      y += FONT_HEIGHT + 1;
      label_w = floor(w / 3);
      let milestones = MILESTONES[elem];
      let my_v = char.elems[elem];
      let font = uiGetFont();
      for (let ii = 0; ii < milestones.length; ++ii) {
        let level = (ii + 1) * 3;
        let ms = milestones[ii];
        if (my_v >= level) {
          font.draw({
            x: x + 8,
            y, z,
            style: style_magenta,
            text: '[unlocked]',
          });
        }
        pair(`${level}`, milestoneOneline(ms));
      }
      label_w = floor(w * 2/ 3);
      y += 6;
      pair(`${char.name}'s ${ELEMENT_NAMES[elem]} Affinity:`,
        `${my_v}/${maxElementalAffinity(char.level)}`);
    }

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
