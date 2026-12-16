/* eslint prefer-template:off, @stylistic/max-len:off, @typescript-eslint/no-unused-vars:off */
import assert from 'assert';
import { CrawlerCell } from 'common/crawler_state';
import { autoAtlas } from 'glov/client/autoatlas';
import { cmd_parse } from 'glov/client/cmds';
import { ALIGN } from 'glov/client/font';
import { inputTouchMode } from 'glov/client/input';
import {
  panel,
  PanelParam,
  uiGetFont,
  uiTextHeight,
} from 'glov/client/ui';
import { WithRequired } from 'glov/common/types';
import { dialogIconsRegister } from '../common/crawler_events';
import {
  CrawlerScriptAPI,
  CrawlerScriptEventMapIcon,
  CrawlerScriptEventMapIcons,
  crawlerScriptRegisterEvent,
  CrawlerScriptWhen,
} from '../common/crawler_script';
import { myEnt, myEntOptional } from './client_entities';
import { combatStart } from './combat';
import { INDEX_FLOOR } from './crawler_entity_client';
import { crawlerController, crawlerScriptAPI } from './crawler_play';
import {
  dialog,
  DialogParam,
  dialogPush,
  dialogRegister,
} from './dialog_system';
import {
  entitiesAt,
  entityManager,
} from './entity_game_client';
import { render_height, render_width, VIEWPORT_X0, VIEWPORT_Y0 } from './globals';
import { ELEMENT_NAMES } from './mechanics';
import { MONSTERS, randomMonster } from './monsters';
import { randInt, takeMonsterEgg } from './play';
import { statusPush } from './status';

const { floor, round } = Math;

const NAME_BOX_H = 14;
const NAME_BOX_PAD = 6;

export function keyGet(name: string): boolean {
  return crawlerScriptAPI().keyGet(name);
}

export function keySet(name: string): void {
  crawlerScriptAPI().keySet(name);
}

export function keyClear(name: string): void {
  crawlerScriptAPI().keyClear(name);
}

function killEntWhereIStand(type_id: string): void {
  let api = crawlerScriptAPI();
  let ents = entitiesAt(api.pos, api.getFloor(), true);
  ents = ents.filter((ent) => {
    return ent.type_id === type_id;
  });
  if (ents.length) {
    entityManager().deleteEntity(ents[0].id, 'story');
  }
}

function killEntOnFloor(type_id: string): void {
  let api = crawlerScriptAPI();
  let floor_ents = entityManager().indexedGet(INDEX_FLOOR, api.getFloor());
  for (let ent_id_str in floor_ents) {
    let ent = floor_ents[ent_id_str]!;
    if (!ent.fading_out && ent.type_id === type_id) {
      entityManager().deleteEntity(ent.id, 'story');
    }
  }
}

export function onetimeEventForPos(x: number, y: number, query_only?: boolean): boolean {
  let me = myEntOptional();
  let events_done = me ? me.data.events_done = me.data.events_done || {} : {};
  let pos_key = `${crawlerScriptAPI().getFloor()},${x},${y}`;
  if (events_done[pos_key]) {
    return false;
  }
  if (!query_only) {
    events_done[pos_key] = true;
  }
  return true;
}

export function onetimeEvent(query_only?: boolean): boolean {
  let pos = crawlerScriptAPI().pos;
  return onetimeEventForPos(pos[0], pos[1], query_only);
}

export function dialogNameRender(dialog_param: WithRequired<DialogParam, 'name'>, param: PanelParam): void {
  let { name } = dialog_param;
  let name_panel = {
    x: param.x + NAME_BOX_H/2,
    w: 0,
    y: param.y - NAME_BOX_H * 0.8,
    h: NAME_BOX_H,
    z: (param.z || Z.UI) + 0.1,
    color: param.color,
    eat_clicks: false,
  };
  let text_w = uiGetFont().draw({
    ...name_panel,
    x: name_panel.x + NAME_BOX_PAD,
    color: round((param.color?.[3] || 1) * 255),
    size: uiTextHeight() * 0.75,
    z: name_panel.z + 0.2,
    align: ALIGN.VCENTER,
    text: name,
  });
  name_panel.w = text_w + NAME_BOX_PAD * 2;
  panel(name_panel);
}

export function dialogPortraitRender(dialog_param: WithRequired<DialogParam, 'name'>, param: PanelParam): void {
  let x = VIEWPORT_X0;
  let y = VIEWPORT_Y0;
  let w = render_width;
  let h = render_height;
  autoAtlas('ui', 'encounter-border').draw({
    x, y, w, h,
    z: Z.UI - 2,
  });
  x = 46;
  y = 15;
  w = 96;
  h = 112;
  let spr = autoAtlas('portrait', dialog_param.name);
  let sprw = spr.uidata.widths[0];
  let sprh = spr.uidata.heights[0];
  spr.draw({
    x: x + floor((w - sprw) / 2),
    y: y + (h - sprh),
    w: sprw,
    h: sprh,
    z: Z.UI - 1,
  });
}

export function signWithName(name: string, message: string, transient_long?: boolean): void {
  dialogPush({
    name,
    text: message,
    transient: true,
    transient_long,
  });
}

dialogIconsRegister({
  nametest: (param: string, script_api: CrawlerScriptAPI): CrawlerScriptEventMapIcon => {
    return 'icon_exclamation';
  },
});
dialogRegister({
  nametest: function () {
    signWithName('Mr. Someone', 'Test of a sign with a name.', true);
  },
});

// generic / non-iconic
dialogRegister({
  onetime: function (param: string) {
    if (onetimeEvent()) {
      signWithName('', param, true);
    }
  },
  kbhintonetime: function (param: string) {
    if (!inputTouchMode() && onetimeEvent()) {
      dialogPush({
        name: '',
        text: param,
        transient: true,
      });
    }
  },
  stairs_backup: function () {
    crawlerController().forceMoveBackwards();
    dialogPush({
      transient: true,
      transient_dist: 1,
      text: 'This is where you came in, try to find the stairs down instead.',
    });
  },
});

cmd_parse.register({
  cmd: 'status',
  func: function (param, resp_func) {
    statusPush(param);
  },
});

crawlerScriptRegisterEvent({
  key: 'combat',
  when: CrawlerScriptWhen.POST,
  map_icon: CrawlerScriptEventMapIcons.EXCLAIMATION,
  func: (api: CrawlerScriptAPI, cell: CrawlerCell, param: string) => {
    if (!param && cell.props?.foe) {
      param = cell.props?.foe as string;
    }
    if (!param) {
      api.status('key_pickup', '"combat" event requires a string "foe" parameter');
    } else {
      combatStart(param);
    }
  },
});

dialogRegister({
  danger: function () {
    dialogPush({
      text: 'WARNING: This button immediately initiates a [c=cyansh]random encounter[/c].\n\n' +
        'This warning will not be shown again.\n\n' +
        'Normally, once the [c=cyansh]danger bar[/c] is full, [c=cyansh]random encounters[/c] happen with a 50% chance on each step.',
      buttons: [{
        label: 'LET\'S FIGHT!',
        cb: function () {
          combatStart('default');
        },
      }, {
        label: 'THANKS FOR THE WARNING.',
      }]
    });
  },
  train: function () {
    dialogPush({
      name: 'training',
      text: 'PLACEHOLDER',
      buttons: [{
        label: 'OKAY',
      }]
    });
  },
  items: function () {
    dialogPush({
      name: 'items',
      text: 'PLACEHOLDER',
      buttons: [{
        label: 'OKAY',
      }]
    });
  },
  hatcheryinfo: function () {
    dialogPush({
      name: 'hatchery',
      text: 'As everyone knows, eggs are delicious, and can be consumed to enhance you or your teammates, but they can also be hatched into new teammates to fight alongside you!' +
        '\n\nAfter every combat you\'ll receive an egg and can immediately eat it, or choose to keep it and bring it back here to hatch.',
      buttons: [{
        label: 'OKAY',
        cb: 'hatchery',
      }]
    });
  },
  hatchery: function () {
    if (onetimeEvent()) {
      return dialogPush({
        name: 'hatchery',
        text: 'Welcome to The Hatchery!',
        buttons: [{
          label: 'HI!',
          cb: 'hatchery',
        }]
      });
    }
    let { party } = myEnt().data;
    let num_chars = 0;
    let empty_slot = -1;
    let dead_slot = -1;
    let hatchable_slot = -1;
    for (let ii = party.length - 1; ii >= 0; --ii) {
      let char = party[ii];
      if (char && char.hp) {
        ++num_chars;
      }
      if (!char) {
        empty_slot = ii;
      }
      if (char && !char.hp) {
        dead_slot = ii;
      }
      if (char && char.unhatched) {
        hatchable_slot = ii;
      }
    }
    if (empty_slot === -1) {
      empty_slot = dead_slot;
    }
    if (num_chars < 2) {
      assert(empty_slot !== -1);
      let mon_def = MONSTERS[randomMonster(1)];
      return dialogPush({
        name: 'hatchery',
        text: `Your party is looking a little bleak, please take this [c=cyansh]Unhatched L1 ${ELEMENT_NAMES[mon_def.elem]} Egg[/c].`,
        buttons: [{
          label: 'THANKS!',
          cb: function () {
            takeMonsterEgg(empty_slot, {
              level: 1,
              monid: mon_def.id,
              elem: mon_def.elem,
            });
            dialog('hatchery');
          }
        }]
      });
    }
    dialogPush({
      name: 'hatchery',
      text: 'How may I help you?',
      buttons: [{
        label: 'HATCH EGGS',
        cb: function () {
          if (hatchable_slot === -1) {
            return dialogPush({
              name: 'hatchery',
              text: 'Sorry, it doesn\'t look like you have any unhatched eggs.',
              buttons: [{
                label: 'OKAY',
                cb: 'hatchery',
              }]
            });
          }
          let char = party[hatchable_slot];
          assert(char);
          char.unhatched = false;
          dialogPush({
            name: 'hatchery',
            text: `Your egg hatches into a L${char.level} ${char.name}!`,
            buttons: [{
              label: 'YAY',
              cb: 'hatchery',
            }]
          });
        },
      }, {
        label: 'TELL ME ABOUT EGGS',
        cb: 'hatcheryinfo',
      }, {
        label: 'LEAVE',
        cb: function () {
          crawlerController().forceMoveBackwards();
        }
      }]
    });
  },
});
