// GLSL for the homepage atlas (route, stars, dust, glow) and for the planet on
// the AURIS page (noise, atmosphere, record).

export const NOISE = /* glsl */ `
  float hash3(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }
  float noise3(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash3(i), hash3(i + vec3(1, 0, 0)), f.x),
          mix(hash3(i + vec3(0, 1, 0)), hash3(i + vec3(1, 1, 0)), f.x), f.y),
      mix(mix(hash3(i + vec3(0, 0, 1)), hash3(i + vec3(1, 0, 1)), f.x),
          mix(hash3(i + vec3(0, 1, 1)), hash3(i + vec3(1, 1, 1)), f.x), f.y),
      f.z);
  }
  float fbm(vec3 p) {
    float sum = 0.0;
    float amp = 0.5;
    for (int i = 0; i < 5; i++) {
      sum += amp * noise3(p);
      p = p * 2.03 + 17.1;
      amp *= 0.5;
    }
    return sum;
  }
`

export const skyVertex = /* glsl */ `
  varying vec2 vUv;
  varying vec4 vClip;
  void main() {
    vUv = uv;
    gl_Position = vClip = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

export const skyFragment = /* glsl */ `
  uniform sampler2D uMap;
  uniform sampler2D uWall; // the shadow play of the stage
  uniform vec3 uColor;
  uniform vec2 uAt;
  uniform vec4 uWallPlace;
  uniform vec2 uWallSlant;
  uniform float uWallDepth;
  uniform float uAspect;
  varying vec2 vUv;
  varying vec4 vClip;
  // Cubic instead of linear between the few pixels of the picture: a shadow far from its object has a soft edge.
  float soft(sampler2D map, vec2 uv) {
    vec2 size = vec2(textureSize(map, 0));
    vec2 at = uv * size - 0.5;
    vec2 f = fract(at), g = 1.0 - f;
    at -= f;
    vec2 w0 = g * g * g / 6.0, w1 = (4.0 - 6.0 * f * f + 3.0 * f * f * f) / 6.0, w3 = f * f * f / 6.0;
    vec2 w2 = 1.0 - w0 - w1 - w3;
    vec2 a = w0 + w1, b = w2 + w3;
    vec2 low = (at - 0.5 + w1 / a) / size, high = (at + 1.5 + w3 / b) / size;
    return mix(
      mix(texture2D(map, high).r, texture2D(map, vec2(low.x, high.y)).r, a.x),
      mix(texture2D(map, vec2(high.x, low.y)).r, texture2D(map, low).r, a.x), a.y);
  }
  void main() {
    vec2 p = (vClip.xy / vClip.w - uAt) * vec2(uAspect, 1.0);
    float near = pow(max(0.0, 1.0 - length(p * vec2(0.5, 0.6))), 1.6);
    vec2 q = p / (1.0 + dot(p, uWallSlant));
    float s = sin(uWallPlace.z), c = cos(uWallPlace.z);
    q = mat2(c, s, -s, c) * q / uWallPlace.w * 0.5 + 0.5 + uWallPlace.xy;
    vec3 color = texture2D(uMap, vUv).rgb + uColor * near * mix(0.45, soft(uWall, q), uWallDepth);
    gl_FragColor = vec4(color, 1.0);
    #include <colorspace_fragment>
    // Dark gradients show steps without a little noise.
    gl_FragColor.rgb += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
  }
`

export const atmosphereVertex = /* glsl */ `
  varying vec3 vNormalW;
  varying vec3 vViewW;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vNormalW = normalize(mat3(modelMatrix) * normal);
    vViewW = normalize(cameraPosition - world.xyz);
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`

export const atmosphereFragment = /* glsl */ `
  uniform vec3 uAtmo;
  uniform vec3 uLight;
  uniform float uGlow;
  varying vec3 vNormalW;
  varying vec3 vViewW;
  void main() {
    vec3 N = normalize(vNormalW);
    float rim = pow(max(0.0, 0.72 - dot(-N, normalize(vViewW))), 3.2);
    float lit = 0.35 + 0.65 * smoothstep(-0.3, 0.8, dot(-N, normalize(uLight)));
    lit = mix(lit, 1.6, uGlow); // 1 while something happens: the rim flares
    gl_FragColor = vec4(uAtmo * rim * lit * (2.4 + uGlow * 2.0), rim * lit);
    #include <colorspace_fragment>
  }
`

export const ringVertex = /* glsl */ `
  varying vec2 vLocal;
  void main() {
    vLocal = position.xy;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

export const ringFragment = /* glsl */ `
  uniform vec3 uAccent;
  uniform vec3 uMid;
  uniform float uInner;
  uniform float uOuter;
  uniform float uTime;
  varying vec2 vLocal;
  ${NOISE}
  void main() {
    float r = length(vLocal);
    float t = (r - uInner) / (uOuter - uInner);
    float edge = smoothstep(0.0, 0.06, t) * smoothstep(1.0, 0.9, t);
    float a = atan(vLocal.y, vLocal.x);
    // Vinyl: dense grooves with a moving sheen (faded as they alias).
    float g = r * 70.0;
    float groove = mix(0.5 + 0.5 * sin(g * 6.2831853), 0.5, clamp(fwidth(g) * 1.5, 0.0, 1.0));
    float sheen = pow(0.5 + 0.5 * cos(a * 2.0 - uTime * 0.4), 6.0);
    vec3 color = mix(uMid * 0.4, uAccent, groove * 0.35 + sheen * 0.55);
    float alpha = edge * (0.45 + 0.25 * groove);
    gl_FragColor = vec4(color, alpha);
    #include <colorspace_fragment>
  }
`

export const routeVertex = /* glsl */ `
  attribute float aClear;
  varying float vT;
  varying float vDepth;
  varying float vClear;
  void main() {
    vT = uv.x;
    vClear = aClear;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vDepth = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`

export const routeFragment = /* glsl */ `
  uniform vec3 uColor;
  uniform float uTime;
  uniform float uTravelled;
  varying float vT;
  varying float vDepth;
  varying float vClear;
  void main() {
    // Light pulses travel toward the next world; the part of the route
    // already flown is brighter, like a cleared path on a game map.
    float pulse = smoothstep(0.93, 1.0, fract(vT * 9.0 - uTime * 0.18));
    float travelled = 1.0 - smoothstep(uTravelled - 0.004, uTravelled + 0.004, vT);
    // Fade where the tube passes close to the camera, so it never smears.
    float near = smoothstep(2.0, 9.0, vDepth);
    float alpha = (0.16 + 0.32 * travelled + 0.55 * pulse) * near * vClear;
    gl_FragColor = vec4(uColor * (0.8 + pulse), alpha);
    #include <colorspace_fragment>
  }
`

export const pointsVertex = /* glsl */ `
  attribute float aSize;
  attribute float aPhase;
  attribute vec3 aColor;
  uniform float uTime;
  uniform float uPixelRatio;
  varying vec3 vColor;
  varying float vTwinkle;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vTwinkle = 0.65 + 0.35 * sin(uTime * 1.3 + aPhase);
    vColor = aColor;
    gl_PointSize = aSize * uPixelRatio * (60.0 / -mv.z);
    gl_Position = projectionMatrix * mv;
  }
`

export const pointsFragment = /* glsl */ `
  varying vec3 vColor;
  varying float vTwinkle;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float alpha = smoothstep(0.5, 0.0, d);
    gl_FragColor = vec4(vColor * vTwinkle, alpha * vTwinkle);
    #include <colorspace_fragment>
  }
`

export const glowFragment = /* glsl */ `
  uniform vec3 uColor;
  uniform float uIntensity;
  varying vec2 vUv;
  void main() {
    float d = length(vUv - 0.5) * 2.0;
    float glow = pow(max(0.0, 1.0 - d), 2.6) * uIntensity;
    gl_FragColor = vec4(uColor * glow, glow);
    #include <colorspace_fragment>
  }
`

export const glowVertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`
