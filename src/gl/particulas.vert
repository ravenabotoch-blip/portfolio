// Uma nuvem de pontos, três alvos: disperso (position), figura (aFigura), flor (aFlor).
// Toda a posição é calculada aqui: mistura entre alvos + fluxo sem divergência + repulsão do ponteiro.
precision highp float;

attribute vec3 aFigura; // Int16 normalizado (−1..1) × uEscalaAlvo
attribute vec3 aFlor;
attribute vec4 aAleat; // x: tamanho, y: fase, z: tom, w: atraso

uniform float uTempo;
uniform float uFigura;
uniform float uFlor;
uniform float uPolen;
uniform float uRot;
uniform float uLuz;
uniform float uRespira;
uniform vec3 uPonteiro; // xy em NDC, z = força
uniform float uAspecto;
uniform float uTamanho;
uniform vec3 uDesloc;
uniform float uEscala;
uniform float uEscalaAlvo;
uniform float uFracao; // fração visível no estado disperso (≈ 14 mil pontos)
uniform vec3 uCorDisperso;
uniform vec3 uCorDisperso2;
uniform vec3 uCorFigura;
uniform vec3 uCorFolha;
uniform vec3 uCorFlor;
uniform vec3 uCorMiolo;
uniform vec3 uCorPolen;
uniform vec3 uCorLuz;

varying vec3 vCor;
varying float vAlpha;

// campo de fluxo sem divergência (cada componente não depende da própria coordenada),
// barato o bastante para 80 mil pontos por quadro
vec3 fluxo(vec3 p, float t) {
  return vec3(
    sin(p.y * 1.7 + t * 0.31) + 0.5 * sin(p.z * 2.3 - t * 0.23 + 1.7),
    sin(p.z * 1.5 + t * 0.27 + 2.1) + 0.5 * sin(p.x * 2.1 + t * 0.19),
    sin(p.x * 1.6 - t * 0.29 + 4.2) + 0.5 * sin(p.y * 2.4 + t * 0.21 + 0.6)
  );
}
mat3 rotY(float a) { float c = cos(a), s = sin(a); return mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c); }

void main() {
  float atraso = aAleat.w;
  float mFig = smoothstep(atraso * 0.45, atraso * 0.45 + 0.55, uFigura);
  float mFlor = smoothstep(atraso * 0.45, atraso * 0.45 + 0.55, uFlor);

  vec3 fig = aFigura * uEscalaAlvo;
  vec3 flor = aFlor * uEscalaAlvo;
  vec3 alvo = mix(fig, flor, mFlor);
  mat3 R = rotY(uRot);
  float resp = 1.0 + 0.016 * (uRespira - 0.5);
  alvo = R * alvo * uEscala * resp + uDesloc;

  vec3 disperso = position + fluxo(position * 0.55, uTempo * 0.55) * 0.24;
  vec3 p = mix(disperso, alvo, mFig);
  // a figura nunca fica parada: micro-respiração dos pontos
  p += fluxo(p * 2.4 + aAleat.y, uTempo * 0.9) * (0.006 + 0.008 * (1.0 - mFig)) * mFig;

  // fechamento: pólen subindo devagar, recomeçando embaixo
  if (uPolen > 0.001) {
    vec3 q = position;
    float h = 4.6;
    q.y = mod(q.y + uTempo * (0.045 + aAleat.x * 0.06) + h * 0.5, h) - h * 0.5;
    q.x += sin(uTempo * 0.3 + aAleat.y * 6.28) * 0.08;
    q += fluxo(q * 0.7, uTempo * 0.45) * 0.1;
    p = mix(p, q, uPolen);
  }

  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vec4 clip = projectionMatrix * mv;
  vec2 ndc = clip.xy / clip.w;
  vec2 d = (ndc - uPonteiro.xy) * vec2(uAspecto, 1.0);
  float dist = length(d);
  float forca = uPonteiro.z * exp(-dist * dist / 0.032);
  mv.xy += (d / max(dist, 1e-4)) * forca * 0.075 * (-mv.z);
  gl_Position = projectionMatrix * mv;

  // ponto de luz no peito (ato "se compreender")
  vec3 peito = R * vec3(0.0, -0.2, 0.36) * uEscala + uDesloc;
  float luz = uLuz * (1.0 - mFlor * 0.85) * mFig * smoothstep(0.62, 0.0, distance(p, peito));

  float tam = 0.55 + aAleat.x * 0.95;
  float tamFig = mix(1.0 + step(0.92, aAleat.x) * 1.1, 1.0, mFig);
  gl_PointSize = uTamanho * tam * tamFig * (1.0 + luz * 1.8) / -mv.z;

  // cor pela ordem do amanhecer: céu → lavanda (com folha) → pétala → alvorada
  vec3 cDisp = mix(uCorDisperso, uCorDisperso2, step(0.82, aAleat.z));
  vec3 cFig = mix(uCorFigura, uCorFolha, step(0.74, aAleat.z) * smoothstep(0.05, 0.6, uLuz));
  float miolo = smoothstep(0.42, 0.12, length(aFlor.xz * uEscalaAlvo)) * step(0.0, aFlor.y * uEscalaAlvo + 0.1);
  vec3 cFlor = mix(mix(uCorFlor, uCorFigura, step(0.86, aAleat.z)), uCorMiolo, miolo * 0.85);
  vec3 c = mix(cDisp, cFig, mFig);
  c = mix(c, cFlor, mFlor);
  c = mix(c, uCorLuz, clamp(luz * 1.4, 0.0, 0.9));
  c = mix(c, mix(uCorPolen, uCorFlor, step(0.7, aAleat.z)), uPolen);
  vCor = c;

  float prof = smoothstep(-9.0, -4.2, mv.z); // mais longe, mais suave
  float aDisp = mix(0.4, 0.85, prof) * (0.7 + 0.3 * sin(uTempo * 0.5 + aAleat.y * 6.28));
  float aFig = mix(0.5, 0.95, prof);
  float vis = mix(step(aAleat.z * 0.999, uFracao) , 1.0, max(mFig, uPolen * 0.6));
  vAlpha = mix(aDisp, aFig, mFig) * vis;
  vAlpha = mix(vAlpha, mix(0.35, 0.95, aAleat.x), uPolen);
}
