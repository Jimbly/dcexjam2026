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

export const palette_packed = new Float32Array(palette.length * 3);
for (let ii = 0; ii < palette.length; ++ii) {
  palette_packed[ii * 3] = palette[ii][0];
  palette_packed[ii * 3 + 1] = palette[ii][1];
  palette_packed[ii * 3 + 2] = palette[ii][2];
}
