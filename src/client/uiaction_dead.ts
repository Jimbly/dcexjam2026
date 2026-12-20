import { ALIGN } from 'glov/client/font';
import {
  buttonText,
  menuUp,
  panel,
  uiButtonWidth,
  uiGetFont,
  uiTextHeight,
} from 'glov/client/ui';
import * as urlhash from 'glov/client/urlhash';
import {
  myEnt,
} from './client_entities';
import { crawlerController } from './crawler_play';
import {
  game_height,
  game_width,
} from './globals';
import { style_white_shadow } from './styles';
import {
  uiAction,
  UIAction,
  uiActionActive,
  uiActionClear,
} from './uiaction';

const { ceil, floor } = Math;

class DeadAction extends UIAction {
  was_superboss: boolean;
  constructor(was_superboss: boolean) {
    super();
    this.was_superboss = was_superboss;
  }
  tick(): void {

    crawlerController().setFadeOverride(0.75);

    const BORDER_PAD = 32;
    let y = 0 + BORDER_PAD;
    let y0 = y;
    let w = game_width - BORDER_PAD * 2;
    let x = 0 + BORDER_PAD;
    let h = game_height - BORDER_PAD * 2;
    let z = Z.MODAL + 20;

    uiGetFont().drawSizedAligned(style_white_shadow,
      x + 40, y + floor(h/2) - 16, z,
      uiTextHeight(), ALIGN.HCENTER|ALIGN.VBOTTOM|ALIGN.HWRAP,
      w - 40*2, 0, 'Your party has been defeated.');

    let button_w = uiButtonWidth() * 2;
    if (buttonText({
      x: x + floor(w - button_w)/2, y: y + floor(h/2), z,
      w: button_w,
      text: this.was_superboss ? 'Return to Title' : 'Awake in town',
      auto_focus: true,
    })) {
      if (this.was_superboss) {
        urlhash.go('');
      } else {
        let { party } = myEnt().data;
        for (let ii = 0; ii < party.length; ++ii) {
          let char = party[ii];
          if (char && char.char_type === 'hero') {
            char.hp = 1;
          }
        }
        crawlerController().goToFloor(10, 'stairs_in', 'respawn');
        uiActionClear();
      }
    }

    y += h / 2;

    panel({
      x: x + floor(w/10),
      y: y0,
      w: ceil(w * 4/5),
      h: y - y0 + BORDER_PAD,
      z: Z.MODAL + 18,
    });

    menuUp();
  }
}
DeadAction.prototype.name = 'Dead';
DeadAction.prototype.is_overlay_menu = true;
DeadAction.prototype.is_fullscreen_ui = true;
DeadAction.prototype.dim_music = 1;

export function deadOpen(was_superboss: boolean): void {
  uiAction(new DeadAction(was_superboss));
}

export function deadActive(): boolean {
  return uiActionActive(DeadAction);
}
