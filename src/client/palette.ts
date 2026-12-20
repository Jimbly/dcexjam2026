import { vec4ColorFromIntColor } from 'glov/client/font';
import { vec4, Vec4 } from 'glov/common/vmath';

export const palette_font = [
  0x0D0F08FF,
  0x00aaaaFF,
  0xaa00aaFF,
  0xffffffFF,

  0xff5555FF,
  0xff55ffFF,
  0x555555FF,
  0xaaaaaaFF,
  0x0000aaFF,
  0x5555ffFF,
  0x00aa00FF,
  0x55ff55FF,
  0x55ffffFF,
  0xaa0000FF,
  0xaa5500FF,
  0xffff55FF,
];

function toVec4(c: number): Vec4 {
  return vec4ColorFromIntColor(vec4(), c);
}

export const palette = palette_font.map(toVec4);

function packedPalette(pal: number[]): Float32Array {
  let ret = new Float32Array(4 * 3);
  for (let ii = 0; ii < 4; ++ii) {
    let c = vec4ColorFromIntColor(vec4(), pal[ii]);
    ret[ii * 3] = c[0];
    ret[ii * 3 + 1] = c[1];
    ret[ii * 3 + 2] = c[2];
  }
  return ret;
}

export const palette_packed = packedPalette(palette_font);


export const palette_variations = [
  packedPalette([ // default
    0x0D0F08FF,
    0x00aaaaFF,
    0xaa00aaFF,
    0xffffffFF,
  ]),
  packedPalette([ // gameboy
    0x081820FF,
    0x88c070FF,
    0x346856FF,
    0xe0f8d0FF,
  ]),
  packedPalette([ // CGA #1H
    0x000000FF,
    0x55ff55ff,
    0xff5555FF,
    0xffff55FF,
  ]),
  packedPalette([ // CGA #1L
    0x000000FF,
    0x00aaaaff,
    0xaa00aaFF,
    0xaaaaaaFF,
  ]),
  packedPalette([ // CGA #1H
    0x000000FF,
    0x55ffffff,
    0xff55ffFF,
    0xffffffFF,
  ]),

  packedPalette([ // temp golden
    0x0D0F08FF,
    0x00aaaaFF,
    0xaa00aaFF,
    0xffff00FF,
  ]),
];
