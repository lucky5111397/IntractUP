/* eslint-disable */
// Delivered by Originkit · stack: nextjs · styling: tailwind
"use client"

/**
 * GumballSurge — an endless bed of matte, satin-finished balls seen low and
 * close, with a surge of colour washing across it. Where the surge sits the
 * balls swell, lift and saturate into candy colours; past its edge they
 * fade through pastels into a cool-white grid. Matched to the user's
 * reference still (colour ball-pit render).
 *
 * Rendering: every ball is an instanced impostor quad, ray-traced exactly
 * into an ID buffer. Analytic sphere occlusion, colour bleed and a soft
 * key-light shadow from each pixel's lattice neighbours are gathered at half
 * resolution; one shading pass then lights each pixel once, with a satin
 * sheen and a hue-shifted rim (crimson cores with yellow rims on the orange,
 * as in the reference). Silhouettes and creases are anti-aliased
 * analytically, and a half-resolution gather adds the reference's shallow
 * depth of field.
 *
 * Balls live on a hex lattice and are simulated on the CPU: the big ones
 * spaced like a real heap's, the rest a bed beneath them. A swollen ball
 * presses its smaller neighbours down into the bed, so the heap never cuts
 * through itself. Hover paints colour into the balls under the cursor,
 * which bounce up on springs and fade back over a trail. A tap rings out a
 * surge from the point tapped.
 *
 * @framerSupportedLayoutWidth any
 * @framerSupportedLayoutHeight any
 * @framerIntrinsicWidth 1200
 * @framerIntrinsicHeight 675
 */
import { useEffect, useRef, useState, type CSSProperties } from "react"

type RGBA = [number, number, number, number]

const COLOR_CACHE = new Map<string, RGBA | null>()

/** Cached per string, so the frame loop parses nothing and allocates nothing. */
function parseColor(input: string | undefined, fallback: RGBA): RGBA {
    if (typeof input !== "string") return fallback
    let hit = COLOR_CACHE.get(input)
    if (hit === undefined) {
        hit = parseColorRaw(input)
        COLOR_CACHE.set(input, hit)
    }
    return hit ?? fallback
}

function parseColorRaw(raw: string): RGBA | null {
    let s = raw.trim()
    const v = /^var\(\s*--[^,]+,\s*(.+)\)$/.exec(s)
    if (v) s = v[1].trim()
    if (s[0] === "#") {
        const h = s.slice(1)
        const x = (a: string) => parseInt(a, 16)
        let r: number, g: number, b: number, a = 255
        if (h.length === 3 || h.length === 4) {
            r = x(h[0] + h[0]); g = x(h[1] + h[1]); b = x(h[2] + h[2])
            if (h.length === 4) a = x(h[3] + h[3])
        } else if (h.length === 6 || h.length === 8) {
            r = x(h.slice(0, 2)); g = x(h.slice(2, 4)); b = x(h.slice(4, 6))
            if (h.length === 8) a = x(h.slice(6, 8))
        } else return null
        const out: RGBA = [r / 255, g / 255, b / 255, a / 255]
        return out.every(Number.isFinite) ? out : null
    }
    const m = /^(rgba?|hsla?)\(([^)]*)\)$/i.exec(s)
    if (!m) return null
    const parts = m[2].split(/[\s,/]+/).filter(Boolean)
    if (parts.length < 3) return null
    const num = (p: string, scale: number) => (p.endsWith("%") ? (parseFloat(p) / 100) * scale : parseFloat(p))
    const alpha = parts.length > 3 ? num(parts[3], 1) : 1
    let rgb: [number, number, number]
    if (m[1].toLowerCase().startsWith("rgb")) {
        rgb = [num(parts[0], 255) / 255, num(parts[1], 255) / 255, num(parts[2], 255) / 255]
    } else {
        const hh = (((parseFloat(parts[0]) % 360) + 360) % 360) / 360
        const ss = num(parts[1], 1), ll = num(parts[2], 1)
        const q = ll < 0.5 ? ll * (1 + ss) : ll + ss - ll * ss
        const p = 2 * ll - q
        const f = (t: number) => {
            t = (t + 1) % 1
            if (t < 1 / 6) return p + (q - p) * 6 * t
            if (t < 1 / 2) return q
            if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6
            return p
        }
        rgb = [f(hh + 1 / 3), f(hh), f(hh - 1 / 3)]
    }
    const out: RGBA = [rgb[0], rgb[1], rgb[2], alpha]
    return out.every(Number.isFinite) ? (out.map((c) => Math.min(1, Math.max(0, c))) as RGBA) : null
}

function num(v: unknown, d: number): number {
    return typeof v === "number" && Number.isFinite(v) ? v : d
}
const clampN = (v: unknown, lo: number, hi: number, d: number) => Math.max(lo, Math.min(hi, num(v, d)))
const smooth = (a: number, b: number, x: number) => {
    const t = Math.max(0, Math.min(1, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)
}

// ── colour: each swatch splits into a deeper core and a lighter, hue-turned rim ──

const toLin = (c: number) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4))
const cbrt = (x: number) => Math.sign(x) * Math.pow(Math.abs(x), 1 / 3)

/**
 * OKLCH shift of an sRGB colour, returned in linear RGB. Warm hues turn
 * toward yellow at the rim and toward red in the core, the way the
 * reference's orange reads crimson in the middle and gold at the edge;
 * cool hues barely turn.
 */
function shade(c: RGBA, dL: number, spread: number, side: number, chroma: number, out: Float32Array, o: number) {
    const r = toLin(c[0]), g = toLin(c[1]), b = toLin(c[2])
    const l = cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
    const m = cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
    const s = cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
    const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s
    const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s
    const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
    const C = Math.hypot(A, B)
    let h = Math.atan2(B, A)
    const w = Math.max(0, Math.cos(h - 70 * D2R)) * Math.min(1, C * 12)
    h += side * spread * D2R * w * 0.5
    const L2 = Math.max(0, Math.min(1, L + dL))
    const C2 = C * chroma
    const a2 = C2 * Math.cos(h), b2 = C2 * Math.sin(h)
    const l3 = Math.pow(L2 + 0.3963377774 * a2 + 0.2158037573 * b2, 3)
    const m3 = Math.pow(L2 - 0.1055613458 * a2 - 0.0638541728 * b2, 3)
    const s3 = Math.pow(L2 - 0.0894841775 * a2 - 1.291485548 * b2, 3)
    out[o] = Math.max(0, Math.min(1, 4.0767416621 * l3 - 3.3077115913 * m3 + 0.2309699292 * s3))
    out[o + 1] = Math.max(0, Math.min(1, -1.2684380046 * l3 + 2.6097574011 * m3 - 0.3413193965 * s3))
    out[o + 2] = Math.max(0, Math.min(1, -0.0041960863 * l3 - 0.7034186147 * m3 + 1.707614701 * s3))
}

// ── defaults: one source of truth for the signature and the panel ──

const DEFAULT_COLORS = [
    "#F0603A",
    "#F7DA22",
    "#EC3E9C",
    "#2C9FE0",
    "#5CCB82",
    "#3FC9C0",
    "#A578E8",
    "#FF8A4C",
    "#F25FAE",
    "#56B8F0",
]

const DEFAULTS = {
    background: "#00FFE5",
    coverage: 0,
    scale: 60,
    growth: 5,
    ballColor: "#FFFFFF",
    sheen: 6,
    focus: 45,
    blur: 2,
    speed: 4,
}

const DEFAULT_PLACEMENT = { x: 0, y: 0, angle: 0, tilt: 0 }
type Placement = typeof DEFAULT_PLACEMENT

const DEFAULT_POINTER = { hover: true, reach: 5, strength: 6, ripple: true, focusPull: 3 }
type PointerCfg = typeof DEFAULT_POINTER

/** Tuning values behind the look. Out of the box Advanced changes nothing. */
const DEFAULT_ADVANCED = {
    seed: 0,
    frontWidth: 70,
    edgeNoise: 35,
    lift: 60,
    fov: 28,
    pitch: 38,
    yaw: 22,
    lightAngle: -40,
    lightHeight: 55,
    hueSpread: 40,
    occlusion: 100,
    bounce: 100,
    shadow: 60,
    rimLight: 60,
    highlightSize: 11,
    haze: 100,
    grain: 0.8,
    swellMs: 700,
    wobble: 30,
    trailMs: 1600,
    rippleSpeed: 9,
}
type Advanced = typeof DEFAULT_ADVANCED

export interface GumballSurgeProps {
    /** The candy colours the surge paints balls in; each ball draws one at random. */
    colors?: string[]
    /** The floor showing in the gaps between balls, and the fallback if WebGL is unavailable. */
    background?: string
    /** Share of the frame the colour surge covers, from the left. */
    coverage?: number
    /** How big the field draws; 100% is the reference framing. */
    scale?: number
    /** 0–10: how far coloured balls swell beyond the resting white ones. */
    growth?: number
    /** The resting ball colour outside the surge. */
    ballColor?: string
    /** 0–10: the satin highlight on every ball. */
    sheen?: number
    /** Where the focus plane sits, as a share of the frame from the bottom. */
    focus?: number
    /** 0–10: depth-of-field strength. */
    blur?: number
    placement?: Partial<Placement>
    pointer?: Partial<PointerCfg>
    /** 0–10: how fast the surge drifts across the field. */
    speed?: number
    advanced?: Partial<Advanced>
    style?: CSSProperties
}

const D2R = Math.PI / 180
/** Lattice domain (cells per side), wrapped, so the field never runs out. Power of two for `& DM`. */
const D = 256
const DM = D - 1
const ROW = Math.sqrt(3) / 2
/** Resting ball radius in lattice spacings: the reference's white balls nearly touch. */
const R0 = 0.485
/** Camera distance at Scale 100%, in lattice spacings: fits the reference's ball size. */
const BASE_DIST = 15.6
const MAX_PAL = 12
const RIPPLES = 4
const RIP_LIFE = 2.2
/** Device-pixel budget; a 4K frame steps down instead of heating the laptop. */
const PIXEL_BUDGET = 2.0e6
const DOF_TAPS = 32
/** Fixed physics substep (s), so 120 Hz screens neither speed up nor double the work. */
const STEP = 1 / 120

// ── GLSL ──

const CAMERA_GLSL = `
uniform vec2 uRes;
uniform vec3 uCamPos;
uniform vec3 uCamR;
uniform vec3 uCamU;
uniform vec3 uCamF;
uniform vec2 uTan;
uniform vec2 uShift;
vec3 rayDir(vec2 fc) {
  vec2 ndc = fc / uRes * 2.0 - 1.0 - uShift;
  return normalize(uCamF + uCamR * ndc.x * uTan.x + uCamU * ndc.y * uTan.y);
}`

/** Shared by the ID and shading passes: one texel per lattice cell (height, radius, palette slot,
 * colour amount). Balls never move sideways, so their x and z come from the lattice itself. */
const LATTICE_GLSL = `
uniform sampler2D uCell;
uniform ivec3 uBox;
const float ROW = ${ROW.toFixed(7)};
vec3 cellXZ(ivec2 u) { return vec3(float(u.x) + 0.5 * float(u.y & 1), 0.0, float(u.y) * ROW); }
// The wrapped index an ID carries, back to lattice coordinates inside this frame's window.
ivec2 unwrap(int idx) {
  ivec2 w = ivec2(idx & ${DM}, idx >> 8);
  return uBox.xy + ((w - uBox.xy) & ${DM});
}
vec4 ballAt(ivec2 u, out vec4 cell) {
  cell = texelFetch(uCell, u & ${DM}, 0);
  vec3 c = cellXZ(u);
  return vec4(c.x, cell.x, c.z, cell.y);
}`

const ID_VERT = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
${CAMERA_GLSL}
${LATTICE_GLSL}
flat out vec4 vS;
flat out int vId;
void main() {
  ivec2 u = ivec2(uBox.x + gl_InstanceID % uBox.z, uBox.y + gl_InstanceID / uBox.z);
  vec4 cell;
  vec4 s = ballAt(u, cell);
  ivec2 w = u & ${DM};
  vS = s;
  vId = w.y * ${D} + w.x + 1;
  vec3 rel = s.xyz - uCamPos;
  float x = dot(rel, uCamR), y = dot(rel, uCamU), z = dot(rel, uCamF);
  float r = s.w;
  // Gone (sunk under the floor, or not grown) or behind the lens: no quad at all.
  if (r < 0.02 || s.y + r < 0.0 || z < r * 1.05 + 0.05) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  // Exact screen bounds of the sphere: the two tangent planes per axis.
  float z2 = z * z - r * r;
  float kx = r * sqrt(x * x + z2), ky = r * sqrt(y * y + z2);
  vec2 lo = vec2(x * z - kx, y * z - ky) / z2;
  vec2 hi = vec2(x * z + kx, y * z + ky) / z2;
  vec2 m = mix(lo, hi, vec2(gl_VertexID & 1, gl_VertexID >> 1));
  gl_Position = vec4(m / uTan + uShift, 0.0, 1.0);
}`

const ID_FRAG = `#version 300 es
precision highp float;
precision highp int;
${CAMERA_GLSL}
uniform float uFar;
flat in vec4 vS;
flat in int vId;
out vec4 o;
void main() {
  vec3 rd = rayDir(gl_FragCoord.xy);
  vec3 oc = uCamPos - vS.xyz;
  float b = dot(oc, rd);
  float h = b * b - dot(oc, oc) + vS.w * vS.w;
  if (h < 0.0) discard;
  float t = -b - sqrt(h);
  // The floor hides whatever part of a ball has sunk below it.
  if (uCamPos.y + rd.y * t < 0.0) discard;
  gl_FragDepth = t / uFar;
  o = vec4(float(vId & 255), float((vId >> 8) & 255), float(vId >> 16), 255.0) / 255.0;
}`

const FULL_VERT = `#version 300 es
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`

/**
 * Lighting gather shared by the half-resolution gather pass and the shading
 * pass's fallback: which surface a pixel sees, and what its neighbours do to it.
 */
const GATHER_GLSL = `
uniform sampler2D uIds;
uniform sampler2D uAlb;
uniform vec3 uL;
uniform float uSoft;
int idAt(ivec2 px) {
  ivec3 v = ivec3(texelFetch(uIds, px, 0).rgb * 255.0 + 0.5);
  return v.r | (v.g << 8) | (v.b << 16);
}

// Occlusion, coloured bounce and key-light shadow from the 5x5 lattice block
// around a point (less its far corners): analytic sphere terms, so every
// crevice darkens and every ball tints its neighbours the way the reference's
// do. Each neighbour's colour comes ready-mixed from uAlb.
void gather(vec3 p, vec3 n, ivec2 c, bool self, out float occ, out vec3 bnc, out float sh) {
  occ = 0.0; bnc = vec3(0.0); sh = 1.0;
  for (int j = -2; j <= 2; j++) {
    for (int i = -2; i <= 2; i++) {
      if ((self && i == 0 && j == 0) || (abs(i) == 2 && abs(j) == 2)) continue;
      ivec2 u = c + ivec2(i, j);
      vec4 cell;
      vec4 s = ballAt(u, cell);
      if (s.w < 0.02 || s.y + s.w < 0.0) continue;
      vec3 di = s.xyz - p;
      float l2 = dot(di, di);
      float l = sqrt(l2);
      float ob = clamp(dot(n, di) / l, 0.0, 1.0) * s.w * s.w / l2;
      if (ob > 0.002) {
        occ += ob;
        bnc += ob * texelFetch(uAlb, u & ${DM}, 0).rgb;
      }
      // Soft shadow toward the key (IQ's sphere penumbra).
      float b = dot(-di, uL);
      if (b < 0.0) {
        float hh = b * b - l2 + s.w * s.w;
        float d = sqrt(max(0.0, s.w * s.w - hh)) - s.w;
        float t = -b - sqrt(max(hh, 0.0));
        sh *= smoothstep(0.0, 1.0, uSoft * d / max(t, 1e-3));
      }
    }
  }
}

// The point a pixel sees on surface id (0 is the floor), its normal, and the lattice cell to gather around.
void surface(int id, vec3 rd, out vec3 p, out vec3 n, out ivec2 c) {
  if (id == 0) {
    float t = rd.y < -1e-4 ? -uCamPos.y / rd.y : 1e3;
    p = uCamPos + rd * t;
    n = vec3(0.0, 1.0, 0.0);
    int b = int(floor(p.z / ROW + 0.5));
    c = ivec2(int(floor(p.x - 0.5 * float(b & 1) + 0.5)), b);
    return;
  }
  c = unwrap(id - 1);
  vec4 cell;
  vec4 s = ballAt(c, cell);
  vec3 oc = uCamPos - s.xyz;
  float b = dot(oc, rd);
  float h = s.w * s.w - max(dot(oc, oc) - b * b, 0.0);
  if (h > 0.0) {
    p = uCamPos + rd * (-b - sqrt(h));
    n = (p - s.xyz) / s.w;
  } else {
    // Just outside the silhouette (an anti-aliased edge pixel): the rim point.
    n = normalize(uCamPos - rd * b - s.xyz);
    p = s.xyz + n * s.w;
  }
}`

/**
 * Occlusion, bounce and shadow vary slowly across a ball, so they are
 * gathered at half resolution (a quarter of the work) for the surface each
 * block's corner pixel sees; the shading pass reads them back only where the
 * ID matches, so nothing bleeds across an edge.
 */
const GATHER_FRAG = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
${CAMERA_GLSL}
${LATTICE_GLSL}
${GATHER_GLSL}
uniform float uOcc;
layout(location = 0) out vec4 gA;
layout(location = 1) out vec4 gB;
void main() {
  ivec2 fp = min(ivec2(gl_FragCoord.xy) * 2, ivec2(uRes) - 1);
  vec3 rd = rayDir(vec2(fp) + 0.5);
  int id = idAt(fp);
  vec3 p, n; ivec2 c;
  surface(id, rd, p, n, c);
  float occ, sh; vec3 bnc;
  gather(p, n, c, id != 0, occ, bnc, sh);
  // Bounce and ambient occlusion, final and filterable, so the usual read is one bilinear fetch;
  // the shadow beside the low 16 bits of the ID it was gathered for.
  float ao = clamp(1.0 - occ * uOcc * (id == 0 ? 0.8 : 1.0), 0.0, 1.0);
  gA = vec4(clamp(bnc * 0.5, 0.0, 1.0), ao);
  gB = vec4(sh, float(id & 255) / 255.0, float((id >> 8) & 255) / 255.0, 1.0);
}`

/**
 * Lights each pixel once, for the surface its ID names. Where a neighbour
 * shows something else, it also works out (from geometry alone) how much of
 * this pixel that surface covers and which neighbour carries it; the
 * composite pass blends the two, so edges are anti-aliased without lighting
 * any pixel twice.
 */
const SHADE_FRAG = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
uniform sampler2D uGA;
uniform sampler2D uGB;
${CAMERA_GLSL}
${LATTICE_GLSL}
${GATHER_GLSL}
// Palette: row 0 cores, row 1 rims (linear); column MAX_PAL is the resting ball colour.
uniform sampler2D uPal;
uniform vec3 uGround;
uniform vec3 uSky;
uniform vec3 uKey;
uniform vec3 uFog;
uniform float uBounce;
uniform float uGloss;
uniform vec2 uHi;
uniform vec3 uLT;
uniform vec3 uLB;
uniform float uShadowK;
uniform float uRimK;
uniform float uExpo;
uniform float uFocus;
uniform float uCocK;
uniform float uMaxCoc;
uniform float uFogN;
uniform float uFogF;
uniform float uPixAng;
layout(location = 0) out vec4 o;
layout(location = 1) out vec4 oEdge;

vec3 albedo(vec4 cell, float rim) {
  int k = int(cell.z + 0.5);
  vec3 core = mix(texelFetch(uPal, ivec2(${MAX_PAL}, 0), 0).rgb, texelFetch(uPal, ivec2(k, 0), 0).rgb, cell.w);
  vec3 edge = mix(texelFetch(uPal, ivec2(${MAX_PAL}, 1), 0).rgb, texelFetch(uPal, ivec2(k, 1), 0).rgb, cell.w);
  return mix(core, edge, rim);
}

vec3 light(vec3 n, vec3 rd, vec3 alb, float ao, vec3 bnc, float sh) {
  sh = mix(1.0, sh, uShadowK);
  float sky = (0.38 + 0.62 * n.y) * ao;
  float gnd = (0.5 - 0.5 * n.y) * ao;
  // Wrapped key: light bleeds past the terminator like a satin, slightly translucent shell.
  float key = clamp((dot(n, uL) + 0.25) / 1.25, 0.0, 1.0) * sh;
  vec3 lit = uSky * sky + uGround * gnd * 0.45 + uKey * key + bnc * uSky * uBounce;
  vec3 col = alb * lit;
  vec3 v = -rd;
  float ndv = clamp(dot(n, v), 0.0, 1.0);
  vec3 hv = normalize(uL + v);
  // Clear coat: a Fresnel reflection of the studio (bright dome above, floor below) and a crisp
  // softbox highlight in the key's direction, which is what reads as gloss. The reflection is
  // tinted by the ball's own colour, not the bare white dome, so gloss does not bleach the hue.
  vec3 rf = reflect(rd, n);
  // Fresnel stops short of the last sliver of rim: there it would swing sub-pixel and alias to dots.
  float F = 0.04 + 0.96 * pow(1.0 - max(ndv, 0.2), 5.0);
  // Below the horizon a ball sees the bed of balls, not the bare floor.
  vec3 env = mix(uSky * 0.55, uSky * 1.3, smoothstep(-0.2, 0.6, rf.y)) * ao * mix(alb, vec3(1.0), 0.4);
  // A rectangular softbox, as a studio shoots gloss: the reflected ray's offset from the key,
  // measured on the key's own tangent plane, against the box's half-width and half-height.
  float along = dot(rf, uL);
  vec2 q = vec2(dot(rf, uLT), dot(rf, uLB)) / max(along, 1e-3) / uHi;
  float d = max(abs(q.x), abs(q.y));
  float box = along > 0.0 ? (1.0 - smoothstep(0.6, 1.0, d)) * (0.75 + 0.25 * (1.0 - d)) : 0.0;
  col = mix(col, env, F * uGloss * 0.55);
  col += uKey * (box * 1.7 * (0.3 + F) + pow(clamp(dot(n, hv), 0.0, 1.0), 14.0) * 0.1) * uGloss * sh;
  // The rim catches the dome tinted by the ball itself, so vivid balls glow at the edge, not frost.
  col += uSky * mix(alb, vec3(1.0), 0.12) * pow(1.0 - ndv, 3.0) * uRimK * sky * (0.5 + 0.5 * n.y);
  return col;
}

// The half-res gather around this pixel, bilinear over the samples that see the same surface.
// Inside a ball all four match, and the hardware filter does it in one fetch.
void lit(ivec2 px, int id, out float ao, out vec3 bnc, out float sh) {
  vec2 hp = (vec2(px) + 0.5) * 0.5 - 0.5;
  ivec2 h0 = ivec2(floor(hp));
  vec2 f = hp - vec2(h0);
  ivec2 hl = (ivec2(uRes) + 1) / 2 - 1;
  float w[4];
  float ws = 0.0;
  sh = 0.0;
  int hits = 0;
  for (int k = 0; k < 4; k++) {
    ivec2 o = ivec2(k & 1, k >> 1);
    vec4 b = texelFetch(uGB, clamp(h0 + o, ivec2(0), hl), 0);
    ivec2 qi = ivec2(b.yz * 255.0 + 0.5);
    vec2 wv = mix(1.0 - f, f, vec2(o));
    w[k] = (qi.x | (qi.y << 8)) == (id & 65535) ? wv.x * wv.y + 1e-3 : 0.0;
    if (w[k] > 0.0) hits++;
    sh += b.x * w[k];
    ws += w[k];
  }
  vec4 a;
  if (hits == 4) a = texture(uGA, (hp + 0.5) / vec2(hl + 1));
  else {
    // At an edge, only the samples on this surface count.
    a = vec4(0.0);
    if (ws > 0.0) {
      for (int k = 0; k < 4; k++) a += texelFetch(uGA, clamp(h0 + ivec2(k & 1, k >> 1), ivec2(0), hl), 0) * w[k];
    } else {
      // A rim sliver none of the four landed on: look one sample further out for the same
      // surface, rather than borrow a neighbour's darker crevice (which reads as dotted edges).
      for (int j = -1; j <= 2; j++) {
        for (int i = -1; i <= 2; i++) {
          ivec2 q = clamp(h0 + ivec2(i, j), ivec2(0), hl);
          vec4 b = texelFetch(uGB, q, 0);
          ivec2 qi = ivec2(b.yz * 255.0 + 0.5);
          if ((qi.x | (qi.y << 8)) != (id & 65535)) continue;
          vec2 dv = vec2(q) - hp;
          float wk = 1.0 / (1.0 + dot(dv, dv));
          a += texelFetch(uGA, q, 0) * wk;
          sh += b.x * wk;
          ws += wk;
        }
      }
      if (ws == 0.0) {
        for (int k = 0; k < 4; k++) a += texelFetch(uGA, clamp(h0 + ivec2(k & 1, k >> 1), ivec2(0), hl), 0);
        sh = texelFetch(uGB, clamp(h0, ivec2(0), hl), 0).x * 4.0;
      }
    }
    a /= ws > 0.0 ? ws : 4.0;
  }
  sh /= ws > 0.0 ? ws : 4.0;
  ao = a.a;
  bnc = a.rgb * 2.0;
}

vec3 fogged(vec3 col, float t) {
  return mix(col, uFog, smoothstep(uFogN, uFogF, t));
}

// A ball's outline against this ray. edge: signed distance to its silhouette
// (or to where it sinks into the floor) in pixels, positive inside; front:
// where along the ray it begins; returns where the ray enters it, or -1.
float geom(ivec2 u, vec3 rd, out float edge, out float front) {
  vec4 cell;
  vec4 s = ballAt(u, cell);
  vec3 oc = uCamPos - s.xyz;
  float b = dot(oc, rd);
  float L2 = dot(oc, oc);
  float perp2 = max(L2 - b * b, 0.0);
  float h = s.w * s.w - perp2;
  float t = h > 0.0 ? -b - sqrt(h) : -b;
  edge = (s.w - sqrt(perp2)) / (sqrt(max(L2 - s.w * s.w, 1e-4)) * uPixAng);
  edge = min(edge, (uCamPos.y + rd.y * t) / (t * uPixAng));
  front = -b - s.w;
  return h > 0.0 ? t : -1.0;
}

vec4 shadeBall(int id, ivec2 px, vec3 rd) {
  vec3 p, n; ivec2 u;
  surface(id, rd, p, n, u);
  vec4 cell;
  ballAt(u, cell);
  float t = length(p - uCamPos);
  float ao, sh; vec3 bnc;
  lit(px, id, ao, bnc, sh);
  float rim = smoothstep(0.12, 0.95, 1.0 - clamp(dot(n, -rd), 0.0, 1.0));
  vec3 col = light(n, rd, albedo(cell, rim), ao, bnc, sh);
  // The floor shadows a ball's underside where it meets it.
  col *= mix(0.55, 1.0, smoothstep(0.0, 0.45, p.y));
  return vec4(fogged(col, t), t);
}

vec4 shadeFloor(ivec2 px, vec3 rd) {
  if (rd.y > -1e-4) return vec4(uFog, 1e4);
  vec3 p, n; ivec2 c;
  surface(0, rd, p, n, c);
  float t = length(p - uCamPos);
  float ao, sh; vec3 bnc;
  lit(px, 0, ao, bnc, sh);
  vec3 col = uGround * (uSky * ao + uKey * max(uL.y, 0.0) * sh + bnc * uSky * uBounce * 0.6);
  return vec4(fogged(col, t), t);
}

void main() {
  vec2 fc = gl_FragCoord.xy;
  ivec2 px = ivec2(fc);
  ivec2 lim = ivec2(uRes) - 1;
  vec3 rd = rayDir(fc);
  int A = idAt(px);
  vec4 res = A == 0 ? shadeFloor(px, rd) : shadeBall(A, px, rd);

  // A neighbour showing something else marks an edge: how much of this pixel is ours?
  int B = A;
  float dir = 0.0;
  int k = idAt(min(px + ivec2(1, 0), lim)); if (k != A) { B = k; dir = 0.0; }
  k = idAt(max(px - ivec2(1, 0), ivec2(0))); if (k != A) { B = k; dir = 1.0; }
  k = idAt(min(px + ivec2(0, 1), lim)); if (k != A) { B = k; dir = 2.0; }
  k = idAt(max(px - ivec2(0, 1), ivec2(0))); if (k != A) { B = k; dir = 3.0; }
  float cov = 1.0;
  if (B != A) {
    float eA = 1e4, fA = 1e9, eB = 1e4, fB = 1e9, tA = -1.0, tB = -1.0;
    ivec2 uA = unwrap(A - 1), uB = unwrap(B - 1);
    if (A != 0) tA = geom(uA, rd, eA, fA);
    if (B != 0) tB = geom(uB, rd, eB, fB);
    cov = -1.0;
    if (tA > 0.0 && tB > 0.0) {
      // Both hit: the edge is where two balls meet, not a silhouette. Coverage from how far apart
      // the two surfaces are along the ray, against how fast that gap changes per pixel.
      float e, f;
      vec3 rx = rayDir(fc + vec2(1.0, 0.0)), ry = rayDir(fc + vec2(0.0, 1.0));
      float ax = geom(uA, rx, e, f), bx = geom(uB, rx, e, f), ay = geom(uA, ry, e, f), by = geom(uB, ry, e, f);
      if (ax > 0.0 && bx > 0.0 && ay > 0.0 && by > 0.0) {
        float d0 = tB - tA;
        cov = clamp(0.5 + d0 / max(length(vec2(bx - ax - d0, by - ay - d0)), 1e-5), 0.0, 1.0);
      }
    }
    if (cov < 0.0) {
      bool aFront = A != 0 && (B == 0 || fA <= fB);
      cov = aFront ? clamp(0.5 + eA, 0.0, 1.0) : 1.0 - clamp(0.5 + eB, 0.0, 1.0);
    }
  }

  vec3 col = 1.0 - exp(-res.rgb * uExpo);
  col = pow(col, vec3(1.0 / 2.2));
  float coc = clamp(uCocK * (1.0 - uFocus / res.a), -uMaxCoc, uMaxCoc);
  o = vec4(col, 0.5 + 0.5 * coc / uMaxCoc);
  oEdge = vec4(cov, dir / 3.0, 0.0, 1.0);
}`

/**
 * Depth of field at half resolution: a single-pass scatter-as-gather (after
 * Dennis Gustafsson's "Bokeh depth of field in a single pass"), on a
 * golden-angle spiral read from the shaded frame's mip chain. Alpha says how
 * much the blur should replace the sharp frame: the pixel's own defocus, or
 * a nearer, blurred ball spilling over it.
 */
const DOF_FRAG = `#version 300 es
precision highp float;
precision highp int;
uniform sampler2D uCol;
uniform vec2 uRes;
uniform float uMaxCoc;
uniform float uLod;
uniform int uTaps;
out vec4 o;
void main() {
  vec2 fc = gl_FragCoord.xy;
  vec4 c0 = textureLod(uCol, fc / uRes, 1.0);
  float cc = (c0.a * 2.0 - 1.0) * uMaxCoc;
  float cs = abs(cc);
  vec3 acc = c0.rgb;
  float tot = 1.0;
  float spill = 0.0;
  // A fixed spiral (the mip prefilter already smooths it): a per-pixel random turn reads as fuzz on edges.
  float rot = 0.0;
  float N = float(uTaps);
  float w = 0.5 * uMaxCoc * sqrt(3.14159 / N) + 0.5;
  for (int i = 0; i < 64; i++) {
    if (i >= uTaps) break;
    float fi = float(i);
    float r = uMaxCoc * sqrt((fi + 0.5) / N);
    float an = fi * 2.3999632 + rot;
    vec4 s = textureLod(uCol, (fc + vec2(cos(an), sin(an)) * r) / uRes, uLod);
    float sc = (s.a * 2.0 - 1.0) * uMaxCoc;
    float ss = abs(sc);
    // Behind the centre: it may not blur over something nearer and sharper.
    if (sc > cc) ss = min(ss, cs * 2.0);
    float m = smoothstep(r - w, r + w, ss);
    if (sc < cc - 0.5) spill += m;
    acc += mix(acc / tot, s.rgb, m);
    tot += 1.0;
  }
  o = vec4(acc / tot, clamp(spill * 2.5 / N, 0.0, 1.0));
}`

/** Full resolution: anti-aliased sharp frame, the half-res blur over it, then grain. */
const COMP_FRAG = `#version 300 es
precision highp float;
precision highp int;
uniform sampler2D uCol;
uniform sampler2D uEdge;
uniform sampler2D uDof;
uniform vec2 uRes;
uniform float uUseDof;
uniform float uMaxCoc;
uniform float uGrain;
uniform float uGrainPx;
out vec4 o;
float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
void main() {
  vec2 fc = gl_FragCoord.xy;
  ivec2 px = ivec2(fc);
  vec4 c0 = texelFetch(uCol, px, 0);
  vec3 col = c0.rgb;
  vec2 e = texelFetch(uEdge, px, 0).rg;
  if (e.r < 0.999) {
    int d = int(e.g * 3.0 + 0.5);
    ivec2 off = d == 0 ? ivec2(1, 0) : d == 1 ? ivec2(-1, 0) : d == 2 ? ivec2(0, 1) : ivec2(0, -1);
    vec3 other = texelFetch(uCol, clamp(px + off, ivec2(0), ivec2(uRes) - 1), 0).rgb;
    col = mix(other, col, e.r);
  }
  if (uUseDof > 0.5) {
    // A pixel takes the blur only for its own defocus (measured here, at full resolution, so an
    // in-focus edge stays crisp) or where a nearer, blurred ball spills over it.
    vec4 b = texture(uDof, fc / uRes);
    float own = smoothstep(0.6, 1.6, abs(c0.a * 2.0 - 1.0) * uMaxCoc);
    col = mix(col, b.rgb, max(own, b.a));
  }
  col += (ign(floor(fc / uGrainPx) + 31.0) - 0.5) * uGrain;
  o = vec4(col, 1.0);
}`

// ── field noise ──

function hash2(a: number, b: number, s: number) {
    let h = (Math.imul(a, 0x27d4eb2d) ^ Math.imul(b, 0x165667b1) ^ Math.imul(s + 1, 0x9e3779b9)) | 0
    h = Math.imul(h ^ (h >>> 15), 0x85ebca6b)
    h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35)
    h ^= h >>> 16
    return (h >>> 0) / 4294967296
}

function vnoise(x: number, y: number, s: number) {
    const xi = Math.floor(x), yi = Math.floor(y)
    const xf = x - xi, yf = y - yi
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf)
    const a = hash2(xi, yi, s), b = hash2(xi + 1, yi, s)
    const c = hash2(xi, yi + 1, s), d = hash2(xi + 1, yi + 1, s)
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v
}

export default function GumballSurge({
    colors = ["#FF3500","#F7DA22","#EC3E9C","#2C9FE0","#5CCB82","#3FC9C0","#A578E8","#FF8A4C","#F25FAE","#56B8F0"],
    background = DEFAULTS.background,
    coverage = DEFAULTS.coverage,
    scale = DEFAULTS.scale,
    growth = DEFAULTS.growth,
    ballColor = DEFAULTS.ballColor,
    sheen = DEFAULTS.sheen,
    focus = DEFAULTS.focus,
    blur = DEFAULTS.blur,
    placement,
    pointer,
    speed = DEFAULTS.speed,
    advanced,
    style,
}: GumballSurgeProps) {
    const rootRef = useRef<HTMLDivElement>(null)
    const canvasRef = useRef<HTMLCanvasElement>(null)
    // Merged at render, so the frame loop reads plain values and allocates nothing.
    const cfg = {
        colors: Array.isArray(colors) && colors.length ? colors : DEFAULT_COLORS,
        background, coverage, scale, growth, ballColor, sheen, focus, blur, speed,
        pl: { ...DEFAULT_PLACEMENT, ...placement },
        pt: { ...DEFAULT_POINTER, ...pointer },
        adv: { ...DEFAULT_ADVANCED, ...advanced },
    }
    const cfgRef = useRef(cfg)
    cfgRef.current = cfg
    const wakeRef = useRef<() => void>(() => {})
    // Bumped when the GPU drops the context, so the effect rebuilds everything.
    const [generation, setGeneration] = useState(0)

    // Every prop change redraws, even when the loop has settled to zero.
    useEffect(() => wakeRef.current())

    useEffect(() => {
        const rootEl = rootRef.current
        const canvasEl = canvasRef.current
        if (!rootEl || !canvasEl) return
        const ctx = canvasEl.getContext("webgl2", {
            alpha: false,
            antialias: false,
            depth: false,
            powerPreference: "low-power",
            preserveDrawingBuffer: false,
        }) as WebGL2RenderingContext | null
        // No WebGL2: the root's CSS Background stays showing.
        if (!ctx) return
        const root: HTMLDivElement = rootEl
        const canvas: HTMLCanvasElement = canvasEl
        const gl: WebGL2RenderingContext = ctx

        const shaders: WebGLShader[] = []
        const programs: WebGLProgram[] = []
        let idProg: WebGLProgram, gatherProg: WebGLProgram, shadeProg: WebGLProgram, dofProg: WebGLProgram, compProg: WebGLProgram
        try {
            const compile = (type: number, src: string) => {
                const sh = gl.createShader(type)!
                gl.shaderSource(sh, src)
                gl.compileShader(sh)
                if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh) || "shader")
                shaders.push(sh)
                return sh
            }
            const link = (vs: string, fs: string) => {
                const p = gl.createProgram()!
                gl.attachShader(p, compile(gl.VERTEX_SHADER, vs))
                gl.attachShader(p, compile(gl.FRAGMENT_SHADER, fs))
                gl.linkProgram(p)
                if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || "link")
                programs.push(p)
                return p
            }
            idProg = link(ID_VERT, ID_FRAG)
            gatherProg = link(FULL_VERT, GATHER_FRAG)
            shadeProg = link(FULL_VERT, SHADE_FRAG)
            dofProg = link(FULL_VERT, DOF_FRAG)
            compProg = link(FULL_VERT, COMP_FRAG)
        } catch (err) {
            console.error("GumballSurge:", err)
            return
        }
        const vao = gl.createVertexArray()
        gl.bindVertexArray(vao)

        // Uniforms upload only when their value changed, per program.
        type Slot = { loc: WebGLUniformLocation | null; v: number[] }
        const uniforms = (prog: WebGLProgram) => {
            const slots = new Map<string, Slot>()
            const slot = (name: string) => {
                let s = slots.get(name)
                if (!s) {
                    s = { loc: gl.getUniformLocation(prog, name), v: [NaN, NaN, NaN, NaN] }
                    slots.set(name, s)
                }
                return s
            }
            return {
                f(name: string, a: number) {
                    const s = slot(name)
                    if (s.v[0] === a) return
                    s.v[0] = a
                    gl.uniform1f(s.loc, a)
                },
                i(name: string, a: number) {
                    const s = slot(name)
                    if (s.v[0] === a) return
                    s.v[0] = a
                    gl.uniform1i(s.loc, a)
                },
                v2(name: string, a: number, b: number) {
                    const s = slot(name)
                    if (s.v[0] === a && s.v[1] === b) return
                    s.v[0] = a; s.v[1] = b
                    gl.uniform2f(s.loc, a, b)
                },
                v3(name: string, a: number, b: number, c: number) {
                    const s = slot(name)
                    if (s.v[0] === a && s.v[1] === b && s.v[2] === c) return
                    s.v[0] = a; s.v[1] = b; s.v[2] = c
                    gl.uniform3f(s.loc, a, b, c)
                },
                iv3(name: string, a: number, b: number, c: number) {
                    const s = slot(name)
                    if (s.v[0] === a && s.v[1] === b && s.v[2] === c) return
                    s.v[0] = a; s.v[1] = b; s.v[2] = c
                    gl.uniform3i(s.loc, a, b, c)
                },
            }
        }
        const uId = uniforms(idProg)
        const uGa = uniforms(gatherProg)
        const uSh = uniforms(shadeProg)
        const uDof = uniforms(dofProg)
        const uComp = uniforms(compProg)

        // Ball data: one half-float texel per lattice cell (height, radius, palette slot, colour amount).
        // World x/z stay on the CPU only, for the heap pass; the GPU derives them from the lattice.
        const cellData = new Float32Array(D * D * 4)
        const wx = new Float32Array(D * D)
        const wz = new Float32Array(D * D)
        // Each cell's mid colour (linear, 8-bit), so a neighbour's bounce costs one small fetch.
        const albData = new Uint8Array(D * D * 4)
        const makeLattice = (fmt: number) => {
            const t = gl.createTexture()
            gl.bindTexture(gl.TEXTURE_2D, t)
            gl.texStorage2D(gl.TEXTURE_2D, 1, fmt, D, D)
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
            return t
        }
        const cellTex = makeLattice(gl.RGBA16F)
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, D, D, gl.RGBA, gl.FLOAT, cellData)
        const albTex = makeLattice(gl.RGBA8)
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, D, D, gl.RGBA, gl.UNSIGNED_BYTE, albData)

        // Render targets: the ID buffer (with depth); the shaded frame (with mips for the blur) and its
        // edge coverage; the half-resolution blur.
        const idTex = gl.createTexture()
        const depthRb = gl.createRenderbuffer()
        const idFbo = gl.createFramebuffer()
        const colTex = gl.createTexture()
        const edgeTex = gl.createTexture()
        const colFbo = gl.createFramebuffer()
        const dofTex = gl.createTexture()
        const dofFbo = gl.createFramebuffer()
        const gaTex = gl.createTexture()
        const gbTex = gl.createTexture()
        const gFbo = gl.createFramebuffer()
        let fbW = 0, fbH = 0, levels = 1
        const tex2d = (t: WebGLTexture | null, fmt: number, w: number, h: number, filter: number) => {
            gl.bindTexture(gl.TEXTURE_2D, t)
            gl.texImage2D(gl.TEXTURE_2D, 0, fmt, w, h, 0, fmt === gl.RG8 ? gl.RG : gl.RGBA, gl.UNSIGNED_BYTE, null)
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter)
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter === gl.NEAREST ? gl.NEAREST : gl.LINEAR)
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
        }
        const sizeTargets = (w: number, h: number) => {
            if (w === fbW && h === fbH) return
            fbW = w
            fbH = h
            tex2d(idTex, gl.RGBA8, w, h, gl.NEAREST)
            gl.bindRenderbuffer(gl.RENDERBUFFER, depthRb)
            gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h)
            gl.bindFramebuffer(gl.FRAMEBUFFER, idFbo)
            gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, idTex, 0)
            gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depthRb)
            levels = Math.floor(Math.log2(Math.max(w, h))) + 1
            tex2d(colTex, gl.RGBA8, w, h, gl.LINEAR_MIPMAP_NEAREST)
            gl.generateMipmap(gl.TEXTURE_2D)
            tex2d(edgeTex, gl.RG8, w, h, gl.NEAREST)
            gl.bindFramebuffer(gl.FRAMEBUFFER, colFbo)
            gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, colTex, 0)
            gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, edgeTex, 0)
            gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1])
            tex2d(gaTex, gl.RGBA8, (w + 1) >> 1, (h + 1) >> 1, gl.LINEAR)
            tex2d(gbTex, gl.RGBA8, (w + 1) >> 1, (h + 1) >> 1, gl.NEAREST)
            gl.bindFramebuffer(gl.FRAMEBUFFER, gFbo)
            gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, gaTex, 0)
            gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, gbTex, 0)
            gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1])
            tex2d(dofTex, gl.RGBA8, Math.max(1, w >> 1), Math.max(1, h >> 1), gl.LINEAR)
            gl.bindFramebuffer(gl.FRAMEBUFFER, dofFbo)
            gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, dofTex, 0)
            gl.bindFramebuffer(gl.FRAMEBUFFER, null)
        }

        // Upload only the lattice window in view, split where it wraps the domain.
        gl.pixelStorei(gl.UNPACK_ROW_LENGTH, D)
        const uploadRect = (tex: WebGLTexture | null, data: Float32Array | Uint8Array, a0: number, b0: number, w: number, h: number) => {
            const type = data instanceof Float32Array ? gl.FLOAT : gl.UNSIGNED_BYTE
            gl.bindTexture(gl.TEXTURE_2D, tex)
            let bb = b0 & DM, hLeft = h
            while (hLeft > 0) {
                const hh = Math.min(hLeft, D - bb)
                let aa = a0 & DM, wLeft = w
                while (wLeft > 0) {
                    const ww = Math.min(wLeft, D - aa)
                    gl.texSubImage2D(gl.TEXTURE_2D, 0, aa, bb, ww, hh, gl.RGBA, type, data, (bb * D + aa) * 4)
                    wLeft -= ww
                    aa = 0
                }
                hLeft -= hh
                bb = 0
            }
        }

        // Layout size from ResizeObserver only; never read per frame.
        let cssW = Math.max(1, root.offsetWidth)
        let cssH = Math.max(1, root.offsetHeight)
        let quality = 1
        let renderK = 1
        const applySize = () => {
            const dpr = Math.min(window.devicePixelRatio || 1, 2)
            const budget = Math.min(1, Math.sqrt(PIXEL_BUDGET / Math.max(1, cssW * cssH * dpr * dpr)))
            renderK = dpr * budget * quality
            const w = Math.max(1, Math.round(cssW * renderK))
            const h = Math.max(1, Math.round(cssH * renderK))
            if (canvas.width !== w) canvas.width = w
            if (canvas.height !== h) canvas.height = h
        }
        applySize()
        const ro = new ResizeObserver((entries) => {
            const r = entries[0].contentRect
            cssW = Math.max(1, r.width)
            cssH = Math.max(1, r.height)
            applySize()
            wake()
        })
        ro.observe(root)

        // Pointer: handlers only record; the rect is read once per frame, only after a move or scroll.
        const ptr = { cx: 0, cy: 0, u: 0.5, v: 0.5, over: false, moved: false }
        const tapX: number[] = []
        const tapY: number[] = []
        const onMove = (e: PointerEvent) => {
            ptr.cx = e.clientX
            ptr.cy = e.clientY
            ptr.over = true
            ptr.moved = true
            wake()
        }
        const onLeave = () => {
            ptr.over = false
            wake()
        }
        const onDown = (e: PointerEvent) => {
            onMove(e)
            if (tapX.length < RIPPLES) {
                tapX.push(e.clientX)
                tapY.push(e.clientY)
            }
        }
        const onUp = (e: PointerEvent) => {
            // On touch, lifting the finger ends the hover.
            if (e.pointerType !== "mouse") onLeave()
        }
        const onScroll = () => {
            if (ptr.over) ptr.moved = true
        }
        root.addEventListener("pointerenter", onMove)
        root.addEventListener("pointermove", onMove)
        root.addEventListener("pointerleave", onLeave)
        root.addEventListener("pointerdown", onDown)
        root.addEventListener("pointerup", onUp)
        root.addEventListener("pointercancel", onLeave)
        window.addEventListener("scroll", onScroll, { passive: true, capture: true })

        const mq = typeof window.matchMedia === "function" ? window.matchMedia("(prefers-reduced-motion: reduce)") : null
        let reduced = !!mq?.matches
        const onMq = () => {
            reduced = !!mq?.matches
            wake()
        }
        mq?.addEventListener?.("change", onMq)

        // Off-screen instances and hidden tabs stop drawing entirely.
        let visible = true
        const io = new IntersectionObserver((es) => {
            visible = es[es.length - 1].isIntersecting
            wake()
        })
        io.observe(root)
        const onVis = () => wake()
        document.addEventListener("visibilitychange", onVis)

        let disposed = false
        let lost = false
        let raf = 0
        const onLost = (e: Event) => {
            e.preventDefault()
            disposed = true
            lost = true
            cancelAnimationFrame(raf)
        }
        const onRestored = () => setGeneration((g) => g + 1)
        canvas.addEventListener("webglcontextlost", onLost)
        canvas.addEventListener("webglcontextrestored", onRestored)

        // ── per-cell state (wrapped lattice index) ──
        const N = D * D
        const rGrow = new Float32Array(N)
        const rPal = new Float32Array(N)
        const rJit = new Float32Array(N)
        const rSat = new Float32Array(N)
        const rPhase = new Float32Array(N)
        const heat = new Float32Array(N)
        const sx = new Float32Array(N)
        const sv = new Float32Array(N)
        const seen = new Uint8Array(N)
        const big = new Int32Array(N)
        let seedNow = NaN
        const reseed = (seed: number) => {
            seedNow = seed
            const hs = seed * 7
            for (let k = 0; k < N; k++) {
                const a = k & DM, b = k >> 8
                rPal[k] = hash2(a, b, hs + 3)
                rJit[k] = (hash2(a, b, hs + 4) - 0.5) * 0.3
                rSat[k] = 0.88 + 0.12 * hash2(a, b, hs + 5)
                rPhase[k] = hash2(a, b, hs + 6) * Math.PI * 2
            }
            // Big balls are spaced like a real heap's: a cell swells big only where its draw is the
            // lowest within two balls, so no two bigs sit side by side; mediums fill between them.
            for (let k = 0; k < N; k++) {
                const a = k & DM, b = k >> 8
                const u = hash2(a, b, hs + 1)
                const u2 = hash2(a, b, hs + 2)
                let isBig = true
                let isMed = true
                for (let db = -2; db <= 2; db++) {
                    for (let da = -3; da <= 3; da++) {
                        if (!da && !db) continue
                        const dx = da + 0.5 * (((b + db) & 1) - (b & 1)), dz = db * ROW
                        const d2 = dx * dx + dz * dz
                        if (d2 > 3.1) continue
                        const v = hash2((a + da) & DM, (b + db) & DM, hs + 1)
                        if (v < u) {
                            isBig = false
                            if (d2 < 1.1) isMed = false
                        }
                    }
                }
                // The rest stay the bed: they swell only a touch and take the colour, under the heap.
                rGrow[k] = isBig ? 2.25 + 0.55 * u2 : isMed ? 1.6 + 0.4 * u2 : 1.08 + 0.1 * u2
            }
        }

        // Palette (linear core/rim pairs), rebuilt only when the colours change.
        const palC = new Float32Array(MAX_PAL * 3)
        const palR = new Float32Array(MAX_PAL * 3)
        const baseCR = new Float32Array(6)
        const palTexData = new Float32Array((MAX_PAL + 1) * 2 * 4)
        const palTex = gl.createTexture()
        gl.bindTexture(gl.TEXTURE_2D, palTex)
        gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, MAX_PAL + 1, 2)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
        let palKey = ""
        let palCount = 1

        // Camera, recomputed each frame into fixed slots.
        const cam = { px: 0, py: 0, pz: 0, rx: 0, ry: 0, rz: 0, ux: 0, uy: 0, uz: 0, fx: 0, fy: 0, fz: 0, tx: 1, ty: 1, shx: 0, shy: 0 }
        const hit = { x: 0, y: 0, z: 0, t: 0 }
        /** Where the ray through ndc (x, y) meets the plane at height h, capped at maxT along the ray. */
        const rayPlane = (nx: number, ny: number, h: number, maxT: number) => {
            const ax = (nx - cam.shx) * cam.tx, ay = (ny - cam.shy) * cam.ty
            let dx = cam.fx + cam.rx * ax + cam.ux * ay
            let dy = cam.fy + cam.ry * ax + cam.uy * ay
            let dz = cam.fz + cam.rz * ax + cam.uz * ay
            const l = Math.hypot(dx, dy, dz)
            dx /= l; dy /= l; dz /= l
            let t = dy < -1e-4 ? (h - cam.py) / dy : maxT
            t = Math.min(t, maxT)
            hit.x = cam.px + dx * t
            hit.y = cam.py + dy * t
            hit.z = cam.pz + dz * t
            hit.t = t
        }

        const rip = { x: [0, 0, 0, 0], z: [0, 0, 0, 0], age: [RIP_LIFE, RIP_LIFE, RIP_LIFE, RIP_LIFE], next: 0 }
        const sm = { focus: -1, hov: 0, px: 0, pz: 0 }
        let clock = 0
        let lastDraw = -1
        let frameEma = 16.7
        let slowFrames = 0
        let fastFrames = 0
        let scheduled = false
        let booted = false
        let settled = false
        let brisk = true
        const bigCmp = (i: number, j: number) => cellData[j * 4 + 1] - cellData[i * 4 + 1]

        function wake() {
            if (disposed || scheduled) return
            scheduled = true
            raf = requestAnimationFrame(loop)
        }
        wakeRef.current = () => {
            settled = false
            wake()
        }

        function loop(now: number) {
            scheduled = false
            if (disposed || !visible || document.hidden) {
                lastDraw = -1
                return
            }
            const c = cfgRef.current
            const adv = c.adv
            const pt = c.pt
            const rate = reduced ? 0 : clampN(c.speed, 0, 10, DEFAULTS.speed) / 4
            let ripplesLive = false
            for (let i = 0; i < RIPPLES; i++) if (rip.age[i] < RIP_LIFE) ripplesLive = true
            const active = ptr.moved || tapX.length > 0 || ripplesLive || brisk
            // 60 fps while balls are bouncing or the pointer moves; 30 fps for the slow drift of the surge.
            const gap = active ? 15 : 31
            if (lastDraw >= 0 && now - lastDraw < gap) {
                wake()
                return
            }
            const dt = lastDraw < 0 ? 0 : Math.min((now - lastDraw) / 1000, 1 / 20)
            if (lastDraw >= 0) {
                frameEma += (now - lastDraw - frameEma) * 0.1
                // Step resolution down when frames run long; win it back when there is room again.
                const target = gap + 2
                if (frameEma > target * 1.45) slowFrames++
                else slowFrames = 0
                if (frameEma < target * 1.1) fastFrames++
                else fastFrames = 0
                if (slowFrames > 20 && quality > 0.6) {
                    quality = Math.max(0.6, quality * 0.88)
                    slowFrames = 0
                    applySize()
                } else if (fastFrames > 180 && quality < 1) {
                    quality = Math.min(1, quality * 1.08)
                    fastFrames = 0
                    applySize()
                }
            }
            lastDraw = now

            const seed = Math.round(clampN(adv.seed, 0, 100, 0))
            if (seed !== seedNow) reseed(seed)

            // ── palette ──
            const spread = clampN(adv.hueSpread, 0, 90, DEFAULT_ADVANCED.hueSpread)
            const cols = c.colors
            const key = cols.join("|") + "/" + spread + "/" + c.ballColor
            if (key !== palKey) {
                palKey = key
                palCount = Math.max(1, Math.min(MAX_PAL, cols.length))
                for (let i = 0; i < MAX_PAL; i++) {
                    const col = parseColor(cols[i % palCount], [1, 0.5, 0.3, 1])
                    shade(col, -0.075, spread, -1, 1.05, palC, i * 3)
                    shade(col, 0.07, spread, 1, 0.95, palR, i * 3)
                }
                const base = parseColor(c.ballColor, [0.894, 0.925, 0.922, 1])
                shade(base, -0.03, 0, -1, 1, baseCR, 0)
                shade(base, 0.02, 0, 1, 1, baseCR, 3)
                for (let i = 0; i <= MAX_PAL; i++) {
                    for (let ch = 0; ch < 3; ch++) {
                        palTexData[i * 4 + ch] = i < MAX_PAL ? palC[i * 3 + ch] : baseCR[ch]
                        palTexData[((MAX_PAL + 1) + i) * 4 + ch] = i < MAX_PAL ? palR[i * 3 + ch] : baseCR[3 + ch]
                    }
                }
                gl.pixelStorei(gl.UNPACK_ROW_LENGTH, 0)
                gl.bindTexture(gl.TEXTURE_2D, palTex)
                gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, MAX_PAL + 1, 2, gl.RGBA, gl.FLOAT, palTexData)
                gl.pixelStorei(gl.UNPACK_ROW_LENGTH, D)
            }

            // ── camera: Tilt leans the bed about the camera's right axis, Angle rolls the lens,
            // offsets shift the lens, so the subject slides without its perspective swinging ──
            const pl = c.pl
            const aspect = cssW / cssH
            const tilt = clampN(pl.tilt, -40, 20, 0)
            const pitch = Math.max(14, Math.min(85, clampN(adv.pitch, 10, 89, DEFAULT_ADVANCED.pitch) - tilt)) * D2R
            const yaw = clampN(adv.yaw, -180, 180, DEFAULT_ADVANCED.yaw) * D2R
            const roll = clampN(pl.angle, -180, 180, 0) * D2R
            const dist = BASE_DIST / (clampN(c.scale, 60, 160, DEFAULTS.scale) / 100)
            const fov = clampN(adv.fov, 10, 70, DEFAULT_ADVANCED.fov) * D2R
            cam.fx = Math.sin(yaw) * Math.cos(pitch)
            cam.fy = -Math.sin(pitch)
            cam.fz = Math.cos(yaw) * Math.cos(pitch)
            // right = up × fwd, up = fwd × right; then the roll.
            const rlen = Math.hypot(cam.fz, cam.fx)
            const r0x = cam.fz / rlen, r0z = -cam.fx / rlen
            const u0x = cam.fy * r0z, u0y = cam.fz * r0x - cam.fx * r0z, u0z = -cam.fy * r0x
            const cr = Math.cos(roll), sr = Math.sin(roll)
            cam.rx = r0x * cr + u0x * sr
            cam.ry = u0y * sr
            cam.rz = r0z * cr + u0z * sr
            cam.ux = -r0x * sr + u0x * cr
            cam.uy = u0y * cr
            cam.uz = -r0z * sr + u0z * cr
            cam.px = -cam.fx * dist
            cam.py = 0.5 - cam.fy * dist
            cam.pz = -cam.fz * dist
            cam.ty = Math.tan(fov / 2)
            cam.tx = cam.ty * aspect
            cam.shx = (clampN(pl.x, -50, 50, 0) / 100) * 2
            cam.shy = (-clampN(pl.y, -50, 50, 0) / 100) * 2
            const fogN = dist * 1.35 * (100 / Math.max(1, clampN(adv.haze, 0, 100, 100)))
            const fogF = Math.max(fogN * 1.01, dist * 3.1 * (100 / Math.max(1, clampN(adv.haze, 0, 100, 100))))
            const farT = Math.min(fogF, dist * 3.1)

            // ── pointer ──
            if (ptr.moved || tapX.length) {
                ptr.moved = false
                // Normalised against the box as displayed, so canvas zoom and scaled previews stay exact.
                const r = root.getBoundingClientRect()
                const rw = Math.max(1, r.width)
                const rh = Math.max(1, r.height)
                ptr.u = (ptr.cx - r.left) / rw
                ptr.v = (ptr.cy - r.top) / rh
                for (let i = 0; i < tapX.length; i++) {
                    if (reduced || !pt.ripple) continue
                    rayPlane(((tapX[i] - r.left) / rw) * 2 - 1, 1 - ((tapY[i] - r.top) / rh) * 2, 0.5, dist * 6)
                    const k = rip.next
                    rip.x[k] = hit.x
                    rip.z[k] = hit.z
                    rip.age[k] = 0
                    rip.next = (k + 1) % RIPPLES
                    ripplesLive = true
                }
                tapX.length = 0
                tapY.length = 0
            }
            rayPlane(ptr.u * 2 - 1, 1 - ptr.v * 2, 0.5, dist * 6)
            const ptrT = hit.t
            const hovering = ptr.over && pt.hover !== false
            if (hovering && sm.hov < 0.01) {
                sm.px = hit.x
                sm.pz = hit.z
            }
            // The spot under the cursor follows in ~70 ms.
            const kf = dt > 0 ? 1 - Math.exp(-dt * 14) : 1
            sm.px += (hit.x - sm.px) * kf
            sm.pz += (hit.z - sm.pz) * kf
            sm.hov += ((hovering ? 1 : 0) - sm.hov) * (dt > 0 ? 1 - Math.exp(-dt * 10) : 1)
            if (!hovering && sm.hov < 1e-3) sm.hov = 0

            // Focus: a share of the frame from the bottom; the pointer can pull it like a rack focus.
            const fShare = clampN(c.focus, 0, 100, DEFAULTS.focus) / 100
            rayPlane(0, fShare * 2 - 1, 0.5, farT)
            const pull = (clampN(pt.focusPull, 0, 10, DEFAULT_POINTER.focusPull) / 10) * sm.hov
            const fTarget = hit.t + (Math.min(ptrT, farT) - hit.t) * pull
            if (sm.focus < 0 || dt === 0) sm.focus = fTarget
            else sm.focus += (fTarget - sm.focus) * (1 - Math.exp(-dt * 4))
            const focusMoving = Math.abs(fTarget - sm.focus) > 0.01

            // ── which cells are in view: the frustum's footprint on the floor and at ball-top height ──
            let minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9
            for (let i = 0; i < 8; i++) {
                rayPlane(i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 2.6 : 0, farT)
                minX = Math.min(minX, hit.x); maxX = Math.max(maxX, hit.x)
                minZ = Math.min(minZ, hit.z); maxZ = Math.max(maxZ, hit.z)
            }
            const b0 = Math.floor(minZ / ROW) - 4
            const b1 = Math.min(b0 + D - 8, Math.ceil(maxZ / ROW) + 4)
            const a0 = Math.floor(minX) - 4
            const a1 = Math.min(a0 + D - 8, Math.ceil(maxX) + 4)
            const bw = a1 - a0 + 1, bh = b1 - b0 + 1

            // ── the surge: a soft front across the field, its edge broken by drifting noise ──
            clock = (clock + dt * rate) % 10000
            const hw = dist * cam.ty * aspect
            const rgx = Math.cos(yaw), rgz = -Math.sin(yaw)
            const cOff = (clampN(c.coverage, 0, 100, DEFAULTS.coverage) / 100 * 2 - 1) * hw + hw * 0.12 * Math.sin(clock * 0.23)
            const W = Math.max(0.5, (clampN(adv.frontWidth, 5, 200, DEFAULT_ADVANCED.frontWidth) / 100) * hw)
            const na = clampN(adv.edgeNoise, 0, 100, DEFAULT_ADVANCED.edgeNoise) / 100
            const ndx = clock * 0.05, ndz = clock * 0.031
            const grow = clampN(c.growth, 0, 10, DEFAULTS.growth) / 5
            const liftK = clampN(adv.lift, 0, 200, DEFAULT_ADVANCED.lift) / 100
            const fieldOn = clampN(c.coverage, 0, 100, DEFAULTS.coverage) > 0
            const strength = clampN(pt.strength, 0, 10, DEFAULT_POINTER.strength) / 6
            // The hover heap is sized to the frame, so Reach means the same at any Scale.
            const sig = hw * (0.25 + clampN(pt.reach, 0, 10, DEFAULT_POINTER.reach) * 0.12)
            const inv2s = 1 / (sig * sig)
            // Heat rises in ~120 ms and eases away over the Trail, so leaving is a smooth settle, not a cut.
            const kRise = 1 - Math.exp(-dt / 0.12)
            const kFall = 1 - Math.exp(-dt / (clampN(adv.trailMs, 100, 10000, DEFAULT_ADVANCED.trailMs) / 3000))
            const ripV = clampN(adv.rippleSpeed, 1, 30, DEFAULT_ADVANCED.rippleSpeed)
            for (let i = 0; i < RIPPLES; i++) rip.age[i] = Math.min(RIP_LIFE, rip.age[i] + dt)
            // Spring: period swellMs; Wobble lowers the damping (100 = very bouncy).
            const wk = (2 * Math.PI) / (clampN(adv.swellMs, 100, 3000, DEFAULT_ADVANCED.swellMs) / 1000)
            const zeta = reduced ? 1 : 1 - 0.85 * (clampN(adv.wobble, 0, 100, DEFAULT_ADVANCED.wobble) / 100)
            const kk = wk * wk, cd = 2 * zeta * wk
            const steps = Math.min(8, Math.ceil(dt / STEP))
            const h = steps > 0 ? dt / steps : 0
            const bob = reduced ? 0 : 0.05
            let moving = false
            let fast = false
            let nb = 0

            for (let b = b0; b <= b1; b++) {
                const par = b & 1
                const z = b * ROW
                const row = (b & DM) * D
                for (let a = a0; a <= a1; a++) {
                    const k = row + (a & DM)
                    const x = a + 0.5 * par
                    const rel = x * rgx + z * rgz
                    const nz = vnoise(x * 0.09 + ndx, z * 0.09 + ndz, seed) * 0.65 + vnoise(x * 0.21 - ndz, z * 0.21 + ndx, seed + 9) * 0.35
                    const depth = fieldOn ? 0.5 + (cOff - rel) / W + na * (nz * 2 - 1) + rJit[k] : 0
                    const f = Math.max(0, Math.min(1, depth))
                    // Size leads colour: the pastel band is already heaped high, as in the reference.
                    // Colour ramps in over a shorter span than size, so the surge reads as a wide band
                    // of full candy colour rather than a thin saturated edge inside a mostly white field.
                    const colA = smooth(0.05, 0.55, f) * rSat[k] * (rGrow[k] < 1.5 ? 0.75 : 1)
                    // Deeper into the surge the balls keep swelling, so its far side heaps highest.
                    const growA = smooth(0.02, 0.6, f) + 0.3 * smooth(1, 2.2, depth)
                    // The cursor heats a broad, flat-topped patch (its edge ragged with the same noise as
                    // the surge's), and the heap forms there; tap surges heat a travelling ring.
                    let hb = 0
                    if (sm.hov > 0) {
                        const dx = x - sm.px, dz = z - sm.pz
                        const q = (dx * dx + dz * dz) * inv2s * (1 + 0.9 * na * (nz * 2 - 1)) + rJit[k]
                        hb = q < 4 ? strength * Math.exp(-q * q) * sm.hov : 0
                    }
                    if (ripplesLive) {
                        for (let i = 0; i < RIPPLES; i++) {
                            const age = rip.age[i]
                            if (age >= RIP_LIFE) continue
                            const d = Math.hypot(x - rip.x[i], z - rip.z[i]) - age * ripV
                            if (d > 3 || d < -3) continue
                            const life = 1 - age / RIP_LIFE
                            hb = Math.max(hb, Math.exp(-d * d * 0.55) * life * 0.95)
                        }
                    }
                    const h0 = heat[k]
                    let ht = h0 + (hb - h0) * (hb > h0 ? kRise : kFall)
                    if (ht < 2e-3 && hb === 0) ht = 0
                    heat[k] = ht
                    // Heat reads like depth into the surge: size leads colour, so the heap's rim is pastel.
                    const colH = smooth(0.05, 0.55, ht) * rSat[k] * (rGrow[k] < 1.5 ? 0.75 : 1)
                    const growH = smooth(0.02, 0.6, ht) + 0.3 * smooth(1, 1.6, ht)
                    const tgt = growA > growH ? growA : growH
                    if (!seen[k]) {
                        seen[k] = 1
                        // First appearance: arrive at rest, except on the very first frame, where every ball blooms in.
                        sx[k] = booted && !reduced ? tgt : 0
                        sv[k] = 0
                    }
                    let p = sx[k], vel = sv[k]
                    for (let s = 0; s < steps; s++) {
                        vel += (kk * (tgt - p) - cd * vel) * h
                        p += vel * h
                    }
                    if (reduced) {
                        p = tgt
                        vel = 0
                    }
                    sx[k] = p
                    sv[k] = vel
                    const dh = Math.abs(ht - h0)
                    if (dh > 1e-4 || Math.abs(vel) > 2e-3 || Math.abs(tgt - p) > 2e-3) moving = true
                    if (dh > 4e-3 || Math.abs(vel) > 0.6) fast = true
                    const sw = p > 0 ? p : 0
                    const r = Math.max(R0 * 0.6, R0 * (1 + (rGrow[k] - 1) * grow * p))
                    const o = k * 4
                    wx[k] = x
                    wz[k] = z
                    // At rest every ball sits on the floor; only swollen ones lift and bob.
                    cellData[o] = r + liftK * (r - R0) + bob * sw * Math.sin(clock * 1.7 + rPhase[k])
                    cellData[o + 1] = r
                    const pi = Math.min(palCount - 1, Math.floor(rPal[k] * palCount))
                    const amt = colA > colH ? colA : colH
                    cellData[o + 2] = pi
                    cellData[o + 3] = amt
                    for (let ch = 0; ch < 3; ch++) {
                        const bm = (baseCR[ch] + baseCR[ch + 3]) * 0.5
                        const pm = (palC[pi * 3 + ch] + palR[pi * 3 + ch]) * 0.5
                        albData[o + ch] = (bm + (pm - bm) * amt) * 255
                    }
                    if (r > R0 + 1e-3) big[nb++] = k
                }
            }
            booted = true

            // ── no interpenetration: biggest first, each swollen ball presses the smaller neighbours it
            // would cut into down into the bed beneath it ──
            const bigs = big.subarray(0, nb)
            bigs.sort(bigCmp)
            for (let n = 0; n < nb; n++) {
                const j = bigs[n]
                const oj = j * 4
                const xj = wx[j], yj = cellData[oj], zj = wz[j], rj = cellData[oj + 1]
                const aj = j & DM, bj = j >> 8
                const reachB = Math.ceil((rj + R0 * 3) / ROW)
                const reachA = Math.ceil(rj + R0 * 3)
                for (let db = -reachB; db <= reachB; db++) {
                    const row = ((bj + db) & DM) * D
                    for (let da = -reachA; da <= reachA; da++) {
                        if (da === 0 && db === 0) continue
                        const i = row + ((aj + da) & DM)
                        const oi = i * 4
                        const ri = cellData[oi + 1]
                        if (ri > rj || (ri === rj && i < j)) continue
                        const dx = wx[i] - xj, dz = wz[i] - zj
                        const need = ri + rj
                        const d2 = dx * dx + dz * dz
                        if (d2 >= need * need) continue
                        // Pressed down, but never under the bed: a ball deep in a crevice stays in view
                        // and nests against the bigger one, as the reference's heap does.
                        const y = Math.max(yj - Math.sqrt(need * need - d2), 0)
                        if (y < cellData[oi]) cellData[oi] = y
                    }
                }
            }
            // ponytail: neighbours are read from this frame's window, so a ball within reach of the
            // window's edge may see last frame's data there; the 4-cell margin keeps that off screen.

            uploadRect(cellTex, cellData, a0, b0, bw, bh)
            uploadRect(albTex, albData, a0, b0, bw, bh)

            // ── draw ──
            const W2 = canvas.width, H2 = canvas.height
            sizeTargets(W2, H2)
            const pixAng = (2 * cam.ty) / H2
            const lightAz = clampN(adv.lightAngle, -180, 180, DEFAULT_ADVANCED.lightAngle) * D2R
            const lightEl = clampN(adv.lightHeight, 5, 90, DEFAULT_ADVANCED.lightHeight) * D2R
            // Light from behind the camera's shoulder, turned by Light Angle (negative = from the left).
            const fhx = cam.fx / rlen, fhz = cam.fz / rlen
            let lx = (-fhx * Math.cos(lightAz) + r0x * Math.sin(lightAz)) * Math.cos(lightEl)
            const ly = Math.sin(lightEl)
            let lz = (-fhz * Math.cos(lightAz) + r0z * Math.sin(lightAz)) * Math.cos(lightEl)
            const ll = Math.hypot(lx, ly, lz)
            lx /= ll
            const lyN = ly / ll
            lz /= ll

            const setCam = (u: ReturnType<typeof uniforms>) => {
                u.v2("uRes", W2, H2)
                u.v3("uCamPos", cam.px, cam.py, cam.pz)
                u.v3("uCamR", cam.rx, cam.ry, cam.rz)
                u.v3("uCamU", cam.ux, cam.uy, cam.uz)
                u.v3("uCamF", cam.fx, cam.fy, cam.fz)
                u.v2("uTan", cam.tx, cam.ty)
                u.v2("uShift", cam.shx, cam.shy)
            }

            // Pass 1: ball IDs.
            gl.bindFramebuffer(gl.FRAMEBUFFER, idFbo)
            gl.viewport(0, 0, W2, H2)
            gl.clearColor(0, 0, 0, 0)
            gl.clearDepth(1)
            gl.enable(gl.DEPTH_TEST)
            gl.depthFunc(gl.LESS)
            gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
            gl.useProgram(idProg)
            setCam(uId)
            uId.iv3("uBox", a0, b0, bw)
            uId.f("uFar", fogF * 2)
            gl.activeTexture(gl.TEXTURE0)
            gl.bindTexture(gl.TEXTURE_2D, cellTex)
            uId.i("uCell", 0)
            gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, bw * bh)
            gl.disable(gl.DEPTH_TEST)

            // Pass 2: occlusion, bounce and shadow at half resolution.
            const bg = parseColor(c.background, [0.541, 0.58, 0.576, 1])
            const blurK = (clampN(c.blur, 0, 10, DEFAULTS.blur) / 5) * 0.035 * H2
            const maxCoc = Math.max(1, blurK * 1.6)
            const hwG = (W2 + 1) >> 1, hhG = (H2 + 1) >> 1
            gl.bindFramebuffer(gl.FRAMEBUFFER, gFbo)
            gl.viewport(0, 0, hwG, hhG)
            gl.useProgram(gatherProg)
            setCam(uGa)
            uGa.iv3("uBox", a0, b0, bw)
            gl.activeTexture(gl.TEXTURE0)
            gl.bindTexture(gl.TEXTURE_2D, cellTex)
            gl.activeTexture(gl.TEXTURE1)
            gl.bindTexture(gl.TEXTURE_2D, idTex)
            gl.activeTexture(gl.TEXTURE2)
            gl.bindTexture(gl.TEXTURE_2D, albTex)
            uGa.i("uCell", 0)
            uGa.i("uIds", 1)
            uGa.i("uAlb", 2)
            uGa.v3("uL", lx, lyN, lz)
            uGa.f("uSoft", 1.2)
            uGa.f("uOcc", 1.45 * (clampN(adv.occlusion, 0, 200, DEFAULT_ADVANCED.occlusion) / 100))
            gl.drawArrays(gl.TRIANGLES, 0, 3)

            // Pass 3: light every pixel once.
            gl.viewport(0, 0, W2, H2)
            gl.bindFramebuffer(gl.FRAMEBUFFER, colFbo)
            gl.useProgram(shadeProg)
            setCam(uSh)
            uSh.iv3("uBox", a0, b0, bw)
            gl.activeTexture(gl.TEXTURE0)
            gl.bindTexture(gl.TEXTURE_2D, cellTex)
            gl.activeTexture(gl.TEXTURE1)
            gl.bindTexture(gl.TEXTURE_2D, idTex)
            gl.activeTexture(gl.TEXTURE2)
            gl.bindTexture(gl.TEXTURE_2D, albTex)
            gl.activeTexture(gl.TEXTURE3)
            gl.bindTexture(gl.TEXTURE_2D, gaTex)
            gl.activeTexture(gl.TEXTURE4)
            gl.bindTexture(gl.TEXTURE_2D, gbTex)
            gl.activeTexture(gl.TEXTURE5)
            gl.bindTexture(gl.TEXTURE_2D, palTex)
            uSh.i("uPal", 5)
            uSh.i("uCell", 0)
            uSh.i("uIds", 1)
            uSh.i("uAlb", 2)
            uSh.i("uGA", 3)
            uSh.i("uGB", 4)
            uSh.v3("uGround", toLin(bg[0]), toLin(bg[1]), toLin(bg[2]))
            uSh.v3("uSky", 0.74, 0.8, 0.8)
            uSh.v3("uKey", 0.6, 0.585, 0.56)
            uSh.v3("uFog", 0.62, 0.68, 0.68)
            uSh.v3("uL", lx, lyN, lz)
            uSh.f("uBounce", 0.9 * (clampN(adv.bounce, 0, 200, DEFAULT_ADVANCED.bounce) / 100))
            uSh.f("uGloss", clampN(c.sheen, 0, 10, DEFAULTS.sheen) / 10)
            const hiR = clampN(adv.highlightSize, 2, 45, DEFAULT_ADVANCED.highlightSize) * D2R
            uSh.v2("uHi", Math.tan(hiR) * 1.3, Math.tan(hiR) * 0.8)
            // The softbox's frame: its long side lies level, across the light.
            {
                let tx = -lz, tz = lx
                const tl = Math.hypot(tx, tz) || 1
                tx /= tl
                tz /= tl
                uSh.v3("uLT", tx, 0, tz)
                uSh.v3("uLB", lyN * tz, lz * tx - lx * tz, -lyN * tx)
            }
            uSh.f("uShadowK", clampN(adv.shadow, 0, 100, DEFAULT_ADVANCED.shadow) / 100)
            uSh.f("uRimK", (clampN(adv.rimLight, 0, 200, DEFAULT_ADVANCED.rimLight) / 100) * 0.55)
            uSh.f("uExpo", 1.15)
            uSh.f("uFocus", sm.focus)
            uSh.f("uCocK", blurK)
            uSh.f("uMaxCoc", maxCoc)
            uSh.f("uFogN", fogN)
            uSh.f("uFogF", fogF)
            uSh.f("uPixAng", pixAng)
            gl.drawArrays(gl.TRIANGLES, 0, 3)

            // Pass 4: depth of field at half resolution, from the shaded frame's mips.
            const taps = blurK * 1.6 < 0.75 ? 0 : DOF_TAPS
            gl.activeTexture(gl.TEXTURE0)
            gl.bindTexture(gl.TEXTURE_2D, colTex)
            if (taps > 0) {
                gl.generateMipmap(gl.TEXTURE_2D)
                const hw2 = Math.max(1, W2 >> 1), hh2 = Math.max(1, H2 >> 1)
                const cocH = maxCoc / 2
                gl.bindFramebuffer(gl.FRAMEBUFFER, dofFbo)
                gl.viewport(0, 0, hw2, hh2)
                gl.useProgram(dofProg)
                uDof.i("uCol", 0)
                uDof.v2("uRes", hw2, hh2)
                uDof.f("uMaxCoc", cocH)
                uDof.i("uTaps", taps)
                uDof.f("uLod", Math.round(1 + Math.max(0, Math.min(levels - 2, Math.log2(Math.max(1, cocH * Math.sqrt(Math.PI / DOF_TAPS))) - 0.5))))
                gl.drawArrays(gl.TRIANGLES, 0, 3)
            }

            // Pass 5: anti-aliased edges, the blur over the sharp frame, grain; to the screen.
            gl.bindFramebuffer(gl.FRAMEBUFFER, null)
            gl.viewport(0, 0, W2, H2)
            gl.useProgram(compProg)
            gl.activeTexture(gl.TEXTURE1)
            gl.bindTexture(gl.TEXTURE_2D, edgeTex)
            gl.activeTexture(gl.TEXTURE2)
            gl.bindTexture(gl.TEXTURE_2D, dofTex)
            gl.activeTexture(gl.TEXTURE0)
            uComp.i("uCol", 0)
            uComp.i("uEdge", 1)
            uComp.i("uDof", 2)
            uComp.v2("uRes", W2, H2)
            uComp.f("uUseDof", taps > 0 ? 1 : 0)
            uComp.f("uMaxCoc", maxCoc)
            // Grain is sized in CSS pixels, so it never magnifies into blotches.
            uComp.f("uGrain", clampN(adv.grain, 0, 30, DEFAULT_ADVANCED.grain) / 100)
            uComp.f("uGrainPx", Math.max(1, renderK))
            gl.drawArrays(gl.TRIANGLES, 0, 3)

            settled = !moving && !ripplesLive && !focusMoving && (sm.hov === 0 || sm.hov > 0.999)
            brisk = fast || focusMoving || (sm.hov > 0 && sm.hov < 0.99)
            // The drift and bob only show on swollen balls; an all-white bed at rest draws nothing.
            if ((rate > 0 && nb > 0) || !settled || ptr.moved) wake()
        }
        wake()

        return () => {
            disposed = true
            wakeRef.current = () => {}
            cancelAnimationFrame(raf)
            ro.disconnect()
            io.disconnect()
            root.removeEventListener("pointerenter", onMove)
            root.removeEventListener("pointermove", onMove)
            root.removeEventListener("pointerleave", onLeave)
            root.removeEventListener("pointerdown", onDown)
            root.removeEventListener("pointerup", onUp)
            root.removeEventListener("pointercancel", onLeave)
            window.removeEventListener("scroll", onScroll, { capture: true })
            document.removeEventListener("visibilitychange", onVis)
            mq?.removeEventListener?.("change", onMq)
            canvas.removeEventListener("webglcontextlost", onLost)
            canvas.removeEventListener("webglcontextrestored", onRestored)
            // Objects from a lost context are already gone; deleting them again only logs errors.
            if (lost || gl.isContextLost()) return
            gl.deleteVertexArray(vao)
            ;[cellTex, albTex, palTex, idTex, colTex, edgeTex, dofTex, gaTex, gbTex].forEach((t) => gl.deleteTexture(t))
            gl.deleteRenderbuffer(depthRb)
            ;[idFbo, colFbo, dofFbo, gFbo].forEach((f) => gl.deleteFramebuffer(f))
            shaders.forEach((s) => gl.deleteShader(s))
            programs.forEach((p) => gl.deleteProgram(p))
        }
    }, [generation])

    return (
        <div
            ref={rootRef}
            style={{ position: "relative", width: "100%", height: "100%", ...style, overflow: "hidden", background, touchAction: "pan-y" }}
        >
            <canvas
                ref={canvasRef}
                style={{ position: "absolute", inset: 0, width: "100%", height: "100%", display: "block" }}
            />
        </div>
    )
}
