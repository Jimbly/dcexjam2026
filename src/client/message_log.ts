import { ALIGN } from 'glov/client/font';
import { markdownAuto } from 'glov/client/markdown';
import { spriteClipPop, spriteClipPush } from 'glov/client/sprites';
import { UIBox } from 'glov/client/ui';
import { style_white_shadow } from './styles';

let msgs: [string, string][] = [];

export function msgPush(type: string, msg: string): void {
  msgs.push([type, msg]);
}

export function msgRender(rect: UIBox): void {
  while (msgs.length > 5) {
    msgs.shift();
  }
  spriteClipPush(Z.UI, rect.x - 1, rect.y, rect.w + 1, rect.h);
  markdownAuto({
    font_style: style_white_shadow,
    x: rect.x,
    y: rect.y,
    h: rect.h,
    w: rect.w,
    text: msgs.map((a) => a[1]).join('\n'),
    align: ALIGN.HWRAP | ALIGN.VBOTTOM,
  });
  spriteClipPop();
}

export function msgClear(just_type?: string): void {
  if (just_type) {
    msgs = msgs.filter((a) => a[0] !== just_type);
  } else {
    msgs = [];
  }
}
