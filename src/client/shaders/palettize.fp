#pragma WebGL2

precision lowp float;

varying vec2 interp_texcoord;
uniform vec2 half_texel_size;

uniform sampler2D tex0;
void main()
{
  vec3 color00 = texture2D(tex0, interp_texcoord + half_texel_size * vec2(-1.0, -1.0)).rgb;
  vec3 color01 = texture2D(tex0, interp_texcoord + half_texel_size * vec2(-1.0, 1.0)).rgb;
  vec3 color10 = texture2D(tex0, interp_texcoord + half_texel_size * vec2(1.0, -1.0)).rgb;
  vec3 color11 = texture2D(tex0, interp_texcoord + half_texel_size * vec2(1.0, 1.0)).rgb;
  vec3 color = color00 + color01 + color10 + color11;
  color *= 0.25;
  color = max(max(color00, color01), max(color10, color11));
  // color = color00;
  float val = dot(color.rgb, vec3(0.333, 0.333, 0.333));
  gl_FragColor.a = 1.0;
  gl_FragColor.rgb = val > 0.9 ? vec3(1.0, 1.0, 1.0) :
    color.r + color.b > color.g * 2.0 ? vec3(1.0, 0.0, 1.0) :
    color.g + color.b > color.r * 2.0 ? vec3(0.0, 1.0, 1.0) :
    vec3(0.0, 0.0, 0.0);

  // gl_FragColor.rgb = color;

  // TODO: try some appropriately sized and paletted textures
}
