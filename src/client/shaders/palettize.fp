#pragma WebGL2

precision lowp float;

varying vec2 interp_texcoord;

uniform sampler2D tex0;
void main()
{
  vec3 color = texture2D(tex0, interp_texcoord).rgb;
  float val = dot(color.rgb, vec3(0.333, 0.333, 0.333));
  gl_FragColor.a = 1.0;
  gl_FragColor.rgb = val > 0.9 ? vec3(1.0, 1.0, 1.0) :
    color.r + color.b > color.g * 2.0 ? vec3(1.0, 0.0, 1.0) :
    color.g + color.b > color.r * 2.0 ? vec3(0.0, 1.0, 1.0) :
    vec3(0.0, 0.0, 0.0);

  // gl_FragColor.rgb = color;
}
