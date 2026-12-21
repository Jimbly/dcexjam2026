import { platformAdapterGet } from 'glov/client/engine';
import { PlatformAdapter } from 'glov/client/platform-adapter';
import { MenuItem } from 'glov/client/selection_box';
import * as settings from 'glov/client/settings';
import { settingsSet } from 'glov/client/settings';
import {
  SimpleMenu,
  simpleMenuCreate,
} from 'glov/client/simple_menu';
import {
  menuUp,
} from 'glov/client/ui';
import * as urlhash from 'glov/client/urlhash';
import {
  isOnline,
} from './crawler_entity_client';
import { crawlerSaveGame, crawlerSavePlayTime } from './crawler_play';
import {
  game_width,
} from './globals';
import { queueTransition } from './play';
import { setScore } from './title';
import {
  uiAction,
  UIAction,
  uiActionActive,
  uiActionClear,
} from './uiaction';
import { bindUIOpen } from './uiaction_bind_ui';

const { floor } = Math;

let pause_menu_is_title = true;

const PAUSE_MENU_W = floor(220/346*game_width);
let pause_menu: SimpleMenu;
class PauseMenuAction extends UIAction {
  tick(): void {
    if (!pause_menu) {
      pause_menu = simpleMenuCreate({
        x: floor((game_width - PAUSE_MENU_W)/2),
        y: 50,
        z: Z.MODAL + 2,
        width: PAUSE_MENU_W,
        // display: {
        //   xpad: 40,
        //   style_default: style_button_text,
        //   style_selected: fontStyleColored(style_button_text_focused, COLOR_GOLD2),
        //   style_down: style_button_text_focused,
        //   use_markdown: true,
        // },
      });
    }
    let items: MenuItem[] = [{
      name: pause_menu_is_title ? 'Return to Title' : 'Return to game',
      cb: function () {
        uiActionClear();
        if (pause_menu_is_title) {
          queueTransition();
        }
      },
    }, {
      name: 'SFX',
      slider: true,
      value_inc: 0.05,
      value_min: 0,
      value_max: 1,
    }, {
      name: 'Mus',
      slider: true,
      value_inc: 0.05,
      value_min: 0,
      value_max: 1,
    }, {
      name: 'Controls',
      cb: () => {
        uiActionClear();
        bindUIOpen();
      },
    }, {
      name: `Palette: ${[
        'CGA #1 Default', 'GameBoy', 'CGA #0',
        'CGA #1 Low', 'CGA #1 High',
      ][settings.palchoice]}`,
      cb: () => {
        settingsSet('palchoice', (settings.palchoice + 1) % 5);
      }
    }];
    let platform_adapter: PlatformAdapter = platformAdapterGet();
    if (platform_adapter.fscreenAvailable()) {
      items.push({
        name: platform_adapter.fscreenActive() ? 'Exit Fullscreen' : 'Enter Fullescreen',
        cb: function () {
          if (platform_adapter.fscreenActive()) {
            platform_adapter.fscreenExit();
          } else {
            platform_adapter.fscreenEnter();
          }
        }
      });
    }
    if (!pause_menu_is_title) {
      // if (isLocal()) {
      //   items.push({
      //     name: 'Save game',
      //     cb: function () {
      //       crawlerSaveGame('manual');
      //       statusPush('Game saved.');
      //       uiActionClear();
      //     },
      //   });
      // }
      items.push({
        name: isOnline() ? 'Return to Title' : 'Save and Exit',
        cb: function () {
          setScore();
          if (!isOnline()) {
            crawlerSaveGame('auto');
          }
          urlhash.go('');
          queueTransition();
        },
      });
      // if (isLocal()) {
      //   items.push({
      //     name: 'Exit without saving',
      //     cb: function () {
      //       urlhash.go('');
      //       queueTransition();
      //     },
      //   });
      // }
    }

    let volume_item = items[1];
    volume_item.value = settings.volume_sound;
    volume_item.name = `SFX: ${(settings.volume_sound * 100).toFixed(0)}`;
    volume_item = items[2];
    volume_item.value = settings.volume_music;
    volume_item.name = `Mus: ${(settings.volume_music * 100).toFixed(0)}`;

    pause_menu.run({
      slider_w: floor(PAUSE_MENU_W/2),
      items,
    });

    settingsSet('volume_sound', pause_menu.getItem(1).value as number);
    settingsSet('volume_music', pause_menu.getItem(2).value as number);

    menuUp();
  }
}
PauseMenuAction.prototype.name = 'PauseMenu';
PauseMenuAction.prototype.is_overlay_menu = true;

export function pauseMenuOpen(is_title?: boolean): void {
  if (is_title !== undefined) {
    pause_menu_is_title = is_title;
  }
  // In case they're about to exit
  crawlerSavePlayTime('manual');
  crawlerSavePlayTime('auto');

  uiAction(new PauseMenuAction());
}

export function pauseMenuActive(): boolean {
  return uiActionActive(PauseMenuAction);
}
