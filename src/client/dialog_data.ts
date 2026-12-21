/* eslint prefer-template:off, @stylistic/max-len:off, @typescript-eslint/no-unused-vars:off */
import assert from 'assert';
import { CrawlerCell, DirTypeOrCell, JSVec2 } from 'common/crawler_state';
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
import * as urlhash from 'glov/client/urlhash';
import { TSMap, WithRequired } from 'glov/common/types';
import { isInteger } from 'glov/common/util';
import { dialogIconsRegister, parseRot } from '../common/crawler_events';
import {
  CrawlerScriptAPI,
  CrawlerScriptEventMapIcon,
  CrawlerScriptEventMapIcons,
  crawlerScriptRegisterEvent,
  crawlerScriptRegisterFunc,
  CrawlerScriptWhen,
} from '../common/crawler_script';
import { myEnt, myEntOptional } from './client_entities';
import { combatStart, combatStartup } from './combat';
import { INDEX_FLOOR } from './crawler_entity_client';
import { crawlerController, crawlerGameState, crawlerScriptAPI } from './crawler_play';
import {
  dialog,
  DialogButton,
  DialogParam,
  dialogPush,
  dialogRegister,
} from './dialog_system';
import {
  entitiesAt,
  entityManager,
} from './entity_game_client';
import { render_height, render_width, VIEWPORT_X0, VIEWPORT_Y0 } from './globals';
import { palOverride } from './main';
import { addItem, applyCharStats, battleStatsFromCharacter, ELEMENT_NAMES, MAX_POTS, maxElementalAffinity, xpToLevel } from './mechanics';
import { msgClear, msgPush } from './message_log';
import { MONSTERS, randomMonster } from './monsters';
import { autosave, playSound, randInt, takeMonsterEgg } from './play';
import { statusPush } from './status';
import { showHighScores } from './title';
import { ITEM_NAMES, USERKEYS } from './uiaction_inventory';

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

cmd_parse.register({
  cmd: 'key_get',
  help: 'Get a script key',
  prefix_usage_with_help: true,
  usage: '/key_get KEYNAME',
  func: function (param, resp_func) {
    if (!param) {
      return resp_func('Usage: /key_get KEYNAME');
    }
    let v = keyGet(param);
    resp_func(null, `Key "${param}" = ${v}`);
  }
});

cmd_parse.register({
  cmd: 'key_list',
  help: 'List active script keys',
  prefix_usage_with_help: true,
  usage: '/key_list',
  func: function (param, resp_func) {
    let data = crawlerScriptAPI().localDataGet();
    resp_func(null, `Keys = ${(data.keys || []).join(' ')}`);
  }
});

cmd_parse.register({
  cmd: 'key_set',
  help: 'Set a script key',
  prefix_usage_with_help: true,
  usage: '/key_set KEYNAME',
  func: function (param, resp_func) {
    if (!param) {
      return resp_func('Usage: /key_set KEYNAME');
    }
    keySet(param);
    resp_func(null, `Key "${param}" SET`);
  }
});

cmd_parse.register({
  cmd: 'key_clear',
  help: 'Clear a script key',
  prefix_usage_with_help: true,
  usage: '/key_clear KEYNAME',
  func: function (param, resp_func) {
    if (!param) {
      return resp_func('Usage: /key_clear KEYNAME');
    }
    keyClear(param);
    resp_func(null, `Key "${param}" CLEARED`);
  }
});

function killEntWhereIStand(type_id: string, pos?: JSVec2): void {
  let api = crawlerScriptAPI();
  let ents = entitiesAt(pos || api.pos, api.getFloor(), true);
  ents = ents.filter((ent) => {
    return ent.type_id === type_id;
  });
  if (ents.length) {
    entityManager().deleteEntity(ents[0].id, 'story');
  }
}

function killChestWhereIStand(): void {
  let api = crawlerScriptAPI();
  let ents = entitiesAt(api.pos, api.getFloor(), true);
  ents = ents.filter((ent) => {
    return ent.is_chest;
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
  let floor_id = crawlerGameState().floor_id;
  let bg = floor_id >= 11 && floor_id <= 19 ? 'bg-cave' :
    floor_id >= 21 && floor_id <= 29 ? 'bg-ruins' :
    floor_id === 32 || floor_id === 33 ? 'bg-catacombs' :
    floor_id >= 31 && floor_id <= 39 ? 'bg-church' :
    null;
  if (bg) {
    autoAtlas('portrait', bg).draw({
      x, y, w, h,
      z: Z.UI - 1.5,
    });
  }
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

crawlerScriptRegisterEvent({
  key: 'enter_dungeon', // floornum
  when: CrawlerScriptWhen.POST,
  map_icon: CrawlerScriptEventMapIcons.NONE,
  func: (api: CrawlerScriptAPI, cell: CrawlerCell, param: string) => {
    autosave();
    let params = param.split(' ');
    let floor_target = Number(params[0]);
    if (!floor_target || !isInteger(floor_target)) {
      api.status('enter_dungeon', '"enter_dungeon" event requires a parameter in the form: FLOOR');
      return;
    }
    let pos = crawlerScriptAPI().pos;
    myEnt().data.town_pos = [pos[0], pos[1], api.getFloor()];
    api.floorDelta(floor_target - api.getFloor(), 'stairs_in', false);
  },
});

crawlerScriptRegisterEvent({
  key: 'return',
  when: CrawlerScriptWhen.POST,
  map_icon: CrawlerScriptEventMapIcons.NONE,
  func: (api: CrawlerScriptAPI, cell: CrawlerCell, param: string) => {
    autosave();
    let params = param.split(' ');
    let rot = parseRot(params[0]);
    let town_pos = myEnt().data.town_pos;
    let floor_target = town_pos[2];
    playSound('stairs');
    api.floorAbsolute(floor_target, town_pos[0], town_pos[1], rot ?? undefined);
  },
});

crawlerScriptRegisterEvent({
  key: 'sign2',
  when: CrawlerScriptWhen.PRE,
  map_icon: CrawlerScriptEventMapIcons.NONE,
  func: (api: CrawlerScriptAPI, cell: CrawlerCell, param: string) => {
    api.dialog('sign2', param || '...');
  },
});

dialogIconsRegister({
  loot: (param: string, script_api: CrawlerScriptAPI): CrawlerScriptEventMapIcon => {
    return onetimeEvent(true) ? 'icon_chest' : null;
  },
  key: (param: string, script_api: CrawlerScriptAPI): CrawlerScriptEventMapIcon => {
    return keyGet(param) ? null : 'icon_chest';
  },
  enc: (param: string, script_api: CrawlerScriptAPI): CrawlerScriptEventMapIcon => {
    return onetimeEvent(true) ? 'icon_exclamation' : null;
  },
  superboss: (param: string, script_api: CrawlerScriptAPI): CrawlerScriptEventMapIcon => {
    return onetimeEvent(true) ? 'icon_exclamation' : null;
  },
});

dialogRegister({
  loot: function (param: string) {
    if (onetimeEvent()) {
      myEnt().data.event_count++;
      let id = param || ['healpot', 'skillpot'][randInt(2)];
      killChestWhereIStand();
      addItem(id, 1);
      msgPush('loot', `+1 ${ITEM_NAMES[id]}`);
      playSound('pickup');
    }
  },
  key: function (param: string) {
    if (!keyGet(param)) {
      myEnt().data.event_count++;
      keySet(param);
      msgPush('loot', `Acquired [c=cyansh]${(USERKEYS as TSMap<string>)[param] || param}[/c]`);
      playSound('pickup');
    }
    killChestWhereIStand();
  },
  enc: function (param: string) {
    let event_pos = crawlerScriptAPI().pos.slice(0);
    if (onetimeEventForPos(event_pos[0], event_pos[1], true)) {
      msgClear();
      combatStart(param, function (ran) {
        if (ran) {
          crawlerController().forceMoveBackwards();
        } else {
          myEnt().data.event_count++;
          onetimeEventForPos(event_pos[0], event_pos[1], false);
        }
      });
    }
  },
  usekey: function (param: string) {
    if (!keyGet(param)) {
      return;
    }
    if (!keyGet(`${param}_used`)) {
      keySet(`${param}_used`);
      let name = (USERKEYS as TSMap<string>)[param] || param;
      playSound('unlock');
      msgPush('loot', `You use the [c=cyansh]${name}[/c] to unlock the door.`);
    }
  },
  sign2: function (param: string) {
    msgPush('env', param);
  },
  encchurch: function () {
    if (!keyGet('encchurch')) {
      msgClear();
      combatStart('f31a', function (ran) {
        if (ran) {
          crawlerController().forceMoveBackwards();
        } else {
          keySet('encchurch');
        }
      });
    }
  },
  autosave: function () {
    autosave();
  },
  superboss: function () {
    let event_pos = crawlerScriptAPI().pos.slice(0) as JSVec2;
    msgClear();
    combatStart('superboss', function (ran) {
      if (ran) {
        urlhash.go('');
      } else {
        crawlerController().forceMoveBackwards();
        // killEntWhereIStand('beastofdestruction', event_pos);
        if (onetimeEventForPos(event_pos[0], event_pos[1], false)) {
          myEnt().data.event_count += 10;
        }
      }
    });
  },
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
    let buttons: DialogButton[] = [];
    let { party } = myEnt().data;
    for (let ii = 0; ii < party.length; ++ii) {
      let char = party[ii];
      if (char && char.hp && !char.unhatched) {
        let xp_next = xpToLevel(char.level + 1);
        if (xp_next !== undefined) {
          if (char.xp >= xp_next) {
            buttons.push({
              sound: 'levelup',
              label: `${char.name} L${char.level} -> L${char.level + 1}`,
              cb: function () {
                let old_stats = {
                  ...char,
                  ...battleStatsFromCharacter(char),
                };
                char.level++;
                let hatchery_up = false;
                let eff_egg_level = char.level < 4 ? char.level : char.level === 4 ? 3 : 4;
                if (eff_egg_level > myEnt().data.new_egg_level) {
                  myEnt().data.new_egg_level = eff_egg_level;
                  hatchery_up = true;
                }
                applyCharStats(char);
                let new_stats = {
                  ...char,
                  ...battleStatsFromCharacter(char),
                };
                let changed = [];
                let key: keyof typeof new_stats;
                for (key in new_stats) {
                  let new_val = new_stats[key] as number;
                  let old_val = old_stats[key] as number;
                  if (new_val !== old_val && key !== 'elems' && key !== 'level' && !key.endsWith('_max')) {
                    changed.push(`+${new_val-old_val} ${key.toUpperCase()}`);
                  }
                }
                let new_xp_next = xpToLevel(char.level + 1);
                dialogPush({
                  name: 'training',
                  instant: true,
                  text: `[c=cyansh]${char.name}[/c] gains ${changed.join(', ')}` +
                    (char.level <= 3 ? `\n\nNew maximum elemental affinity: [c=cyansh]${maxElementalAffinity(char.level)}[/c]` : '') +
                    `\n\n${new_xp_next ? `XP to next level: [c=cyansh]${char.xp}/${new_xp_next}[/c]` : 'Now at [c=cyansh]MAX LEVEL[/c]!'}` +
                    (hatchery_up ? `\n\nThe [c=cyansh]HATCHERY[/c] now gives L${eff_egg_level} eggs.` : ''),
                  buttons: [{
                    label: 'OKAY',
                    cb: 'train',
                  }],
                });
              }
            });
          }
        }
      }
    }
    buttons.push({
      label: 'NO ONE RIGHT NOW.'
    });
    dialogPush({
      name: 'training',
      text: 'Welcome to the Training Hall!' +
      '\n\nWho\'s ready for training?',
      buttons,
    });
  },
  items: function () {
    let buttons: DialogButton[] = [];
    let counts: TSMap<number> = {};
    let { items } = myEnt().data;
    for (let ii = 0; ii < items.length; ++ii) {
      let item = items[ii];
      counts[item.id] = (counts[item.id] || 0) + item.count;
    }

    if ((counts.healpot || 0) < MAX_POTS || (counts.skillpot || 0) < MAX_POTS) {
      buttons.push({
        label: 'CAN I GET SOME POTIONS?',
        cb: function () {
          addItem('healpot', MAX_POTS - (counts.healpot || 0));
          addItem('skillpot', MAX_POTS - (counts.skillpot || 0));
          dialog('items2');
        }
      });
    }

    buttons.push({
      label: 'NOTHING FOR NOW',
    });
    dialogPush({
      instant: !onetimeEvent(),
      name: 'items',
      text: 'Welcome to Celeste\'s Emporium!' +
        '\n\nWhat\'ll it be?',
      buttons,
    });
  },
  items2: function () {
    let counts: TSMap<number> = {};
    let { items } = myEnt().data;
    for (let ii = 0; ii < items.length; ++ii) {
      let item = items[ii];
      counts[item.id] = (counts[item.id] || 0) + item.count;
    }
    dialogPush({
      name: 'items',
      text: `Sure!  You've now got ${counts.healpot} ${ITEM_NAMES.healpot} and ${counts.skillpot} ${ITEM_NAMES.skillpot}.`,
      buttons: [{
        label: 'THANKS!',
      }],
    });
  },
  inn: function () {
    let any_need_healing = false;
    let { party } = myEnt().data;
    for (let ii = 0; ii < party.length; ++ii) {
      let char = party[ii];
      if (char && (
        char.hp && char.hp < char.hp_max ||
        char.sp && char.sp < char.sp_max
      )) {
        any_need_healing = true;
      }
    }
    dialogPush({
      name: 'inn',
      text: 'Welcome to the Moon and Chalice Inn!\n\nRest here a while and you\'ll once again be ready for adventure.',
      buttons: [{
        sound: any_need_healing ? 'heal' : 'button_click',
        label: 'THANKS, DON\'T MIND IF I DO!',
        cb: function () {
          let dead = '';
          for (let ii = 0; ii < party.length; ++ii) {
            let char = party[ii];
            if (char && char.hp) {
              char.hp = char.hp_max;
              char.sp = char.sp_max;
            }
            if (char && !char.hp) {
              dead = char.name;
            }
          }
          msgPush('loot', 'The party has been fully healed.');
          if (dead) {
            msgPush('loot', `Except for [c=cyansh]${dead}[/c].  There's no fixing dead.`);
          }
        }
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
    let { party, new_egg_level } = myEnt().data;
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
    if (num_chars < (new_egg_level === 1 ? 2 : 3)) {
      assert(empty_slot !== -1);
      let mon_def = MONSTERS[randomMonster(new_egg_level)];
      return dialogPush({
        name: 'hatchery',
        text: `Your party is looking a little bleak, please take this [c=cyansh]Unhatched L${new_egg_level} ${ELEMENT_NAMES[mon_def.elem]} Egg[/c].`,
        buttons: [{
          label: 'THANKS!',
          cb: function () {
            takeMonsterEgg(empty_slot, {
              level: new_egg_level,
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
      instant: true,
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
          let hatchery_up = false;
          let eff_egg_level = char.level <= 3 ? char.level : char.level === 4 ? 3 : 4;
          if (eff_egg_level > new_egg_level) {
            hatchery_up = true;
            myEnt().data.new_egg_level = eff_egg_level;
          }
          dialogPush({
            name: 'hatchery',
            text: `Your egg hatches into a L${char.level} ${char.name}!` +
              (hatchery_up ? `\n\nGood news! The [c=cyansh]HATCHERY[/c] also now stocks L${eff_egg_level} eggs!`: ''),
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
  idol: function () {
    if (keyGet('reward1') && !keyGet('reward1_placed')) {
      keySet('reward1_placed');
      return dialog('sign', 'You place the idol fragment on the altar.  Looks like it\'s missing some more fragments.');
    }
    if (keyGet('reward2') && !keyGet('reward2_placed')) {
      keySet('reward2_placed');
      return dialog('sign', 'You place the idol fragment on the altar.  Looking good!');
    }
    if (keyGet('reward3') && !keyGet('reward3_placed')) {
      keySet('reward3_placed');
      setTimeout(palOverride.bind(null, 5), 2300);
      setTimeout(palOverride.bind(null, null), 3300);
      return dialog('sign', 'You place the idol fragment on the altar.  It begins to pulse and glow with a golden, err, maybe magenta... light.');
    }
  },
  mayor: function () {
    if (keyGet('reward1') && !keyGet('mayor1')) {
      keySet('mayor1');
      return dialogPush({
        name: 'mayor',
        text: 'You found our idol?',
        buttons: [{
          label: 'WELL, A PART OF IT...',
          cb: function () {
            dialogPush({
              name: 'mayor',
              text: 'It\'s okay, I\'m sure it\'ll work if we get all the fragments.\n\nIt\'s magical, anyway, right?',
              buttons: [{
                label: 'SURE.',
              }]
            });
          }
        }]
      });
    }
    if (keyGet('reward2_placed') && !keyGet('reward3')) {
      return dialogPush({
        name: 'mayor',
        text: 'Just one more fragment left!  I bet it\'s in the depths of the old ruins.',
        buttons: [{
          label: 'I\'M ON IT!',
        }]
      });
    }
    if (keyGet('reward3_placed')) {
      return dialogPush({
        name: 'mayor',
        text: 'That\'s it!  You\'ve done it!  Egghaven is saved!',
        buttons: [{
          label: 'YAY',
          cb: function () {
            dialogPush({
              name: 'mayor',
              text: 'I trust you didn\'t run into any trouble down there, just a few kids trying to "save" the monsters?',
              buttons: [{
                label: 'YEAH, THAT\'S ABOUT IT.',
                cb: function () {
                  dialogPush({
                    name: 'mayor',
                    text: 'THANKS FOR PLAYING',
                    buttons: [{
                      label: 'YOU WIN!',
                      cb: function () {
                        keySet('won');
                        autosave();
                        showHighScores();
                      }
                    }],
                  });
                }
              }],
            });
          },
        }]
      });
    }
    if (keyGet('reward1_placed')) {
      return dialogPush({
        name: 'mayor',
        text: 'Look in the old church for the second fragment.',
        buttons: [{
          label: 'OKAY',
        }]
      });
    }
    dialogPush({
      name: 'mayor',
      text: 'Please help restore our idol!\n\nThe thieves could not have gone far, not with so many wild monsters rampaging about...',
      buttons: [{
        label: 'OKAY',
      }]
    });
  },
  closed: function (param) {
    dialogPush({
      name: param,
      text: 'Sorry, this shop is closed for the night, come back tomorrow.',
      buttons: [{
        label: '',
      }]
    });
  },
  exitclosed: function (param) {
    dialogPush({
      name: param,
      text: 'Sorry, it\'s too late to be venturing here, come back in the morning.',
      buttons: [{
        label: '',
      }]
    });
  },
  innintro: function () {
    dialogPush({
      name: 'inn',
      text: 'Welcome to the Moon and Chalice Inn!\n\nTake any room you\'d like.',
      buttons: [{
        label: 'GOOD NIGHT!',
        cb: function () {
          crawlerController().goToFloor(10, 'stairs_in');
        }
      }],
    });
  },
  mayorintro3: function () {
    if (keyGet('mayorintro3')) {
      return;
    }
    keySet('mayorintro3');
    dialogPush({
      name: 'mayor',
      text: 'OH NO!  Someone stole the [c=cyansh]ANCIENT EGG IDOL[/c] in the night!',
      buttons: [{
        label: 'THIS.  THIS IS WHAT COULD GO WRONG.',
        cb: function () {
          dialogPush({
            name: 'mayor',
            text: 'Almost all of the monsters escaped into the\nnearby areas, please "pacify" them, and\nrecover our missing idol, it must be around\nhere somewhere.',
            buttons: [{
              label: 'I WAS PROMISED A PET MONSTER.',
              cb: function () {
                dialogPush({
                  name: 'mayor',
                  text: 'The [c=cyansh]HATCHERY[/c] probably has a few left that didn\'t escape, on account of having not yet hatched, maybe check there.',
                  buttons: [{
                    label: 'OKAY...',
                    cb: function () {
                      dialogPush({
                        name: 'mayor',
                        text: 'Feel free to find me in my office with the\nstar on the door any time you want to talk.',
                        buttons: [{
                          label: 'YEAH... I\'LL DO THAT...',
                        }],
                      });
                    }
                  }],
                });
              }
            }],
          });
        }
      }],
    });
  },
  mayorintro2: function () {
    dialogPush({
      name: 'mayor',
      text: 'Please enjoy a night in the inn and tomorrow our [c=cyansh]HATCHERY[/c] will be open for adoptions!',
      buttons: [{
        label: 'OKAY, I\'LL GO FIND IT',
      }],
    });
  },
  mayorintro: function () {
    if (keyGet('mayorintro')) {
      return;
    }
    keySet('mayorintro');
    killEntWhereIStand('mayor');
    dialogPush({
      name: 'mayor',
      text: 'Welcome to the town of Egghaven!' +
        '\n\nWe\'re known the world around for breeding pet monsters!',
      buttons: [{
        label: 'SO I\'VE HEARD...',
        cb: function () {
          dialogPush({
            name: 'mayor',
            text: 'There\'ll be a really big batch ready tomorrow, our biggest ever!',
            buttons: [{
              label: 'DON\'T THE MONSTERS ATTACK PEOPLE?',
              cb: function () {
                dialogPush({
                  name: 'mayor',
                  text: 'No, the power of the [c=cyansh]ANCIENT EGG IDOL[/c] in the town square keeps them docile.',
                  buttons: [{
                    label: 'WHAT COULD POSSIBLY GO WRONG?',
                    cb: function () {
                      //
                    }
                  }],
                });
              }
            }],
          });
        }
      }],
    });
  },
  f12d: function () {
    if (onetimeEvent()) {
      myEnt().data.event_count++;
      dialogPush({
        name: 'person6',
        text: 'Uh, I seem to have lost my way... both literally and metaphorically... is that the exit behind you?',
        buttons: [{
          label: 'YEAH, GET OUT OF HERE',
        }],
      });
    }
  },
  f32a: function () {
    if (onetimeEvent()) {
      myEnt().data.event_count++;
      dialogPush({
        name: 'flowergirl3',
        text: 'I signed up to save the bunnies, I had no idea a cult was involved, just let me out of here!',
        buttons: [{
          label: 'OKAY',
        }],
      });
    }
  },
});


crawlerScriptRegisterFunc('EGG1', function (
  script_api: CrawlerScriptAPI, cell: CrawlerCell, dir: DirTypeOrCell
): boolean {
  return script_api.keyGet('reward1_placed') && !script_api.keyGet('reward2_placed');
});

crawlerScriptRegisterFunc('EGG2', function (
  script_api: CrawlerScriptAPI, cell: CrawlerCell, dir: DirTypeOrCell
): boolean {
  return script_api.keyGet('reward2_placed') && !script_api.keyGet('reward3_placed');
});

crawlerScriptRegisterFunc('EGG3', function (
  script_api: CrawlerScriptAPI, cell: CrawlerCell, dir: DirTypeOrCell
): boolean {
  return script_api.keyGet('reward3_placed');
});
