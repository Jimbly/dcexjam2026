#pragma WebGL2

// filter ran on viewport to do palette trickery

precision lowp float;

varying vec2 interp_texcoord;
uniform vec2 half_texel_size;

uniform sampler2D tex0;
uniform sampler2D tex1;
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
  // nearest: color = texture2D(tex0, interp_texcoord).rgb;

  gl_FragColor.rgb = texture2D(tex1, vec2(color.r, 0.5)).rgb;
  gl_FragColor.a = 1.0;
}
