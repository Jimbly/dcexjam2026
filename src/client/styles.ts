import { fontStyle } from 'glov/client/font';
import { palette_font } from './palette';

export const COLOR_BLACK = 0;
export const COLOR_CYAN = 1;
export const COLOR_MAGENTA = 2;
export const COLOR_WHITE = 3;

export const style_floater = fontStyle(null, {
  color: palette_font[COLOR_WHITE],
  outline_width: 4,
  outline_color: palette_font[COLOR_BLACK],
});

export const style_text = fontStyle(null, {
  color: palette_font[COLOR_WHITE],
  outline_width: 4,
  outline_color: palette_font[COLOR_BLACK],
});
export const style_damage = style_text;
export const style_incoming_miss = style_text;
export const style_incoming_damage = style_text;

export const style_buttontext = fontStyle(null, {
  glow_xoffs: 2.75,
  glow_yoffs: 2.75,
  glow_color: palette_font[COLOR_MAGENTA],
  glow_inner: 0,
  glow_outer: 1,
  color: palette_font[COLOR_CYAN],
});

export const style_buttontext_on_cyan = fontStyle(style_buttontext, {
  color: palette_font[COLOR_BLACK],
});

export const style_buttontext_focused = fontStyle(style_buttontext, {
  color: palette_font[COLOR_WHITE],
});

export const style_hotkey = fontStyle(style_buttontext, {
  color: palette_font[COLOR_WHITE],
});

export const style_hotkey_on_white = fontStyle(style_buttontext, {
  color: palette_font[COLOR_MAGENTA],
  glow_color: palette_font[COLOR_CYAN],
});

export const style_dead = fontStyle(null, {
  color: palette_font[COLOR_BLACK],
  outline_width: 4,
  outline_color: palette_font[COLOR_MAGENTA],
});

export const style_escaped = fontStyle(null, {
  color: palette_font[COLOR_CYAN],
  // outline_width: 4,
  // outline_color: palette_font[COLOR_CYAN],
});

export const style_white = fontStyle(null, {
  color: palette_font[COLOR_WHITE],
});

export const style_black = fontStyle(null, {
  color: palette_font[COLOR_BLACK],
});

export const style_cyan = fontStyle(null, {
  color: palette_font[COLOR_CYAN],
});

export const style_magenta = fontStyle(null, {
  color: palette_font[COLOR_MAGENTA],
});

export const style_white_shadow = fontStyle(style_buttontext, {
  color: palette_font[COLOR_WHITE],
});

export const style_black_on_cyan = fontStyle(style_buttontext, {
  color: palette_font[COLOR_BLACK],
  glow_color: palette_font[COLOR_CYAN],
});

export const style_black_on_magenta = fontStyle(style_buttontext, {
  color: palette_font[COLOR_BLACK],
  glow_color: palette_font[COLOR_MAGENTA],
});

export const style_enemies = fontStyle(style_buttontext, {
  color: palette_font[COLOR_MAGENTA],
  glow_color: palette_font[COLOR_CYAN],
});

export const style_players = fontStyle(style_buttontext, {
  color: palette_font[COLOR_WHITE],
  glow_color: palette_font[COLOR_CYAN],
});

export const style_cyan_on_black = fontStyle(style_buttontext, {
  color: palette_font[COLOR_CYAN],
  glow_color: palette_font[COLOR_BLACK],
});

export const style_choice_disabled = fontStyle(style_buttontext, {
  color: palette_font[COLOR_BLACK],
  glow_color: palette_font[COLOR_MAGENTA],
});

export const style_fire = fontStyle(null, {
  color: palette_font[COLOR_MAGENTA],
  outline_width: 4,
  outline_color: palette_font[COLOR_CYAN],
});

export const style_ice = fontStyle(style_fire, {
  color: palette_font[COLOR_WHITE],
  outline_color: palette_font[COLOR_CYAN],
});

export const style_light = fontStyle(style_fire, {
  color: palette_font[COLOR_WHITE],
  outline_color: palette_font[COLOR_MAGENTA],
});

export const style_dark = fontStyle(style_fire, {
  color: palette_font[COLOR_BLACK],
  outline_color: palette_font[COLOR_MAGENTA],
});
