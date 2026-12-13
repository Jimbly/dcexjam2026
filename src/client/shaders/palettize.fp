#pragma WebGL2

// filter ran on viewport to do palette trickery

precision lowp float;

varying vec2 interp_texcoord;
uniform vec2 half_texel_size;

uniform sampler2D tex0;
void main()
{
  vec3 color = vec3(0.0);
  for (int dy = 0; dy < 4; dy++) {
    float y = float(dy) * 2.0 - 3.0;
    for (int dx = 0; dx < 4; dx++) {
      float x = float(dx) * 2.0 - 3.0;
      color = max(color, texture2D(tex0, interp_texcoord + half_texel_size * vec2(x, y)).rgb);
    }
  }
  // color = color00;
  float val = dot(color.rgb, vec3(0.333, 0.333, 0.333));
  gl_FragColor.a = 1.0;
  gl_FragColor.rgb = val > 0.8 ? vec3(1.0, 1.0, 1.0) :
    val > 0.2 ?
      color.r > color.g ? vec3(1.0, 0.333, 1.0) :
      vec3(1.0, 0.333, 0.333) :
    vec3(0.03, 0.03, 0.03);

  // gl_FragColor.rgb = color;

  // TODO: try some appropriately sized and paletted textures
}
