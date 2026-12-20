#pragma WebGL2

// Full-screen quantize to palette entries

precision lowp float;

varying vec2 interp_texcoord;
uniform vec3 pal_test[4];
uniform vec3 pal_apply[4];

uniform sampler2D inputTexture0;

float colordist(vec3 a, vec3 b) {
  return dot(abs(a - b), vec3(1.0));
}

void main()
{
  vec3 tex = texture2D(inputTexture0, interp_texcoord).rgb;
  vec3 color = pal_test[0];
  float dist = colordist(tex, color);
  for (int i=1; i < 4; i++) {
    float dist2 = colordist(tex, pal_test[i]);
    if (dist2 < dist) {
      dist = dist2;
      color = pal_apply[i];
    }
  }

  gl_FragColor = vec4(color, 1.0);
}
