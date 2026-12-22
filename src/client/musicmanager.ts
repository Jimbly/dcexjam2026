import { getFrameDt } from 'glov/client/engine';
import { musicSet } from 'glov/client/music';
import type { TSMap } from 'glov/common/types';

const { floor, random } = Math;

let tracks = {

  bossfight2: [
    'bossfight/Arcane_Echoes_02_Imminent Strife_CHIPLOOP',
  ],
  bossfight1: [
    'bossfight/Arcane_Echoes_08_Confrontation_CHIPLOOP',
  ],
  cave: [
    'cave/Arcane_Echoes_03_Wavering Resolve_CHIPLOOP',
    'cave/cavern',
    'cave/forest',
    'cave/ominous-mines',
  ],
  church: [
    'church/Arcane_Echoes_05_Regret_CHIPLOOP',
    'church/Arcane_Echoes_07_The Chill of Solitude_CHIPLOOP',
    'church/Bach - Moog and a Jupiter - OPL - Brass',
    'church/Bach - Moog and a Jupiter - OPL - Strings',
    'church/Bach - Moog and a Jupiter -OPL - Woodwinds',
    'church/Bach Prelude and Fugue in C minor - OPL - LOOP',
    'church/Brahms Val3 OPL - LOOP',
    'church/Chopin - Prelude in E Minor',
    'church/Death Waltz - OPL Loop',
    'church/Patapan-OPL LOOP',
  ],
  combat: [
    'combat/battle1',
    'combat/battle2',
    'combat/cavern-combat',
    'combat/forest-combat-full',
    'combat/mines-combat-full',
  ],
  ruins: [
    'ruins/Arcane_Echoes_01_Awakening_CHIPLOOP',
    'ruins/Arcane_Echoes_04_Warring Factions_CHIPLOOP',
    'ruins/Arcane_Echoes_06_Chosen by the Gods_CHIPLOOP',
    'ruins/getting_started',
    'ruins/RhythmOfTheWilds_06. Undergrowth_CHIPLOOP',
    'ruins/RhythmOfTheWilds_07. Crumbling Expanse_CHIPLOOP',
  ],
  title: [ // subset of town
    'town/Arcane_Echoes_09_Repose_CHIPLOOP',
  ],
  town: [
    'town/Arcane_Echoes_09_Repose_CHIPLOOP',
    'town/Music Box Cute 1 - OPL Loop',
    'town/Music Box Happy 1 - OPL Loop',
    'town/Music Box Sad 1 - OPL Loop',
    'town/Music Box Spooky 1 - OPL Loop',
    'town/town',
  ],
} satisfies TSMap<string[]>;
export type MusicKey = keyof typeof tracks;

const SILENT_TIME = 30*1000;
const LOOP_TIME = 2*60*1000;
let last_key: MusicKey | null;
let cycle_counter = 0;
let cycle_idx = -1;
let last_played_track = '';
export function musicCurTrack(): string | null {
  return last_key && tracks[last_key]?.[cycle_idx] || null;
}
function musicCycle(key: MusicKey | null): string | null {
  if (!key) {
    return null;
  }
  let list = tracks[key];
  if (!list) {
    return key;
  }
  if (key === 'title') {
    key = 'town';
    // handle town -> title
    cycle_idx %= list.length;
  }
  if (last_key !== key) {
    last_key = key;
    cycle_counter = Infinity;
    cycle_idx = -1;
  }
  cycle_counter += getFrameDt();
  let end_time = (cycle_idx === -1 ? SILENT_TIME : LOOP_TIME);
  if (cycle_counter > end_time) {
    cycle_counter = 0;
    if (cycle_idx === -1) {
      do {
        cycle_idx = floor(random() * list.length);
      } while (list[cycle_idx] === last_played_track && list.length > 1);
      last_played_track = list[cycle_idx];
      console.log(`Playing new track "${list[cycle_idx]}"`);
    } else {
      cycle_idx = -1;
    }
  }
  return list[cycle_idx] || null;
}

export function musicManager(music_name: MusicKey | null): void {
  let track_name = musicCycle(music_name);
  musicSet(track_name);
}
