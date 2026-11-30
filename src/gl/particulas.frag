precision highp float;
varying vec3 vCor;
varying float vAlpha;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float r = length(c);
  float a = smoothstep(0.5, 0.12, r) * vAlpha;
  if (a < 0.015) discard;
  gl_FragColor = vec4(vCor, a);
}
