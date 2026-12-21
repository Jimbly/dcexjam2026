export const USERKEYS = {
  keya1: 'Cave Key',
  keyb1: 'Ruins Key 1',
  keyb2: 'Ruins Key 2',
  keyc1: 'Old Church Key 1',
  keyc2: 'Old Church Key 2',
  reward1: 'Egg Idol Fragment',
  reward2: 'Egg Idol Fragment',
  reward3: 'Egg Idol Fragment',
};
const ITEM_NAMES_WITH_HOTKEY: TSMap<string> = {
  healpot: 'Potions of [c=hotkey]H[/c]ealing',
  skillpot: 'S[c=hotkey]k[/c]ill Potions',
  ...USERKEYS,
};

export const ITEM_NAMES: TSMap<string> = {
  healpot: 'Potions of Healing',
  skillpot: 'Skill Potions',
};

import assert from 'assert';
import { autoAtlas } from 'glov/client/autoatlas';
import { ALIGN } from 'glov/client/font';
import { KEYS } from 'glov/client/input';
import { markdownAuto } from 'glov/client/markdown';
import {
  buttonText,
  drawBox,
  menuUp,
  panel,
  uiButtonHeight,
  uiGetFont,
} from 'glov/client/ui';
import { TSMap } from 'glov/common/types';
import { myEnt } from './client_entities';
import { choiceListChoice, choiceListInit, choiceListWasSelected, selectedText } from './combat';
import { keyGet } from './dialog_data';
import {
  FONT_HEIGHT,
  game_height,
  game_width,
} from './globals';
import { queueTransitionDither } from './main';
import { addItem, MAX_POTS } from './mechanics';
import { startPotion } from './play';
import {
  COLOR_WHITE,
  style_black_on_cyan,
  style_buttontext,
  style_cyan_on_black,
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

let new_items: TSMap<true> = {};
function updateKeyItems(): void {
  let { data } = myEnt();
  let { items } = data;
  for (let key in USERKEYS) {
    let idx = items.findIndex((a) => a.id === key);
    if (keyGet(key) && !keyGet(`${key}_placed`)) {
      if (idx === -1) {
        addItem(key, 1);
        new_items[key] = true;
      }
    } else {
      if (idx !== -1) {
        items.splice(idx, 1);
      }
    }
  }
}

class InventoryAction extends UIAction {
  tick(): void {
    let { data } = myEnt();
    let { items } = data;

    updateKeyItems();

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
      w, 0, 'INVENTORY');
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
      y: y0 + h - uiButtonHeight() - 4,
      w: 80,
      z,
      text: fmthotkey({ key: 'MENU_CLOSE', action: 'cancel' }),
      hotactions: ['cancel', 'items'],
      pad_focusable: false,
      markdown: true,
    })) {
      queueTransitionDither();
      uiActionClear();
    }

    let counts: TSMap<number> = {};
    for (let ii = 0; ii < items.length; ++ii) {
      let item = items[ii];
      counts[item.id] = (counts[item.id] || 0) + item.count;
    }

    choiceListInit('inventory', x + 4, y, z, w - 8, 2, FONT_HEIGHT + 1, FONT_HEIGHT + 1, 8,
      COLOR_WHITE, style_cyan_on_black, style_buttontext);

    const LABEL_W = floor(w/2);
    function pair(label: string, value: string | number, usable: boolean, hotkey?: number): boolean {
      let ret = false;
      let mx = label.endsWith('pot') ? MAX_POTS : 0;
      let suffix = new_items[label] ? '[c=magenta] (NEW)[/c]' : '';
      label = ITEM_NAMES_WITH_HOTKEY[label] || label;
      label += suffix;

      let style_value = style_white_shadow;
      if (usable) {
        assert(hotkey);
        if (choiceListChoice('', hotkey)) {
          ret = true;
        }
        if (choiceListWasSelected()) {
          label = selectedText(label);
          style_value = style_black_on_cyan;
        }
      }
      if (!mx && value === 1) {
        markdownAuto({
          x, y, z,
          w,
          align: ALIGN.HCENTER,
          font_style: style_buttontext,
          text: label,
        });
      } else {
        markdownAuto({
          x, y, z,
          w: LABEL_W,
          align: ALIGN.HRIGHT,
          font_style: style_buttontext,
          text: label,
        });
        markdownAuto({
          x: x + LABEL_W + 6, y, z,
          font_style: style_value,
          text: `${value}${mx ? `/${mx}` : ''}`,
        });
      }
      y += FONT_HEIGHT + 1;
      return ret;
    }

    if (pair('healpot', counts.healpot || 0, true, KEYS.H)) {
      uiActionClear();
      startPotion('healpot');
    }
    if (pair('skillpot', counts.skillpot || 0, true, KEYS.K)) {
      uiActionClear();
      startPotion('skillpot');
    }
    for (let ii = 0; ii < items.length; ++ii) {
      let item = items[ii];
      if (item.id.endsWith('pot')) {
        // above
        continue;
      }
      pair(item.id, item.count, false);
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
InventoryAction.prototype.name = 'Inventory';
InventoryAction.prototype.is_overlay_menu = true;
InventoryAction.prototype.is_fullscreen_ui = true;
InventoryAction.prototype.dim_music = 1;

export function inventoryOpen(): void {
  new_items = {};
  queueTransitionDither();
  uiAction(new InventoryAction());
}

export function inventoryActive(): boolean {
  return uiActionActive(InventoryAction);
}
