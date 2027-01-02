/**
 * Hardware-accelerated WebGL CRT television shader (Trinitron / PVM style).
 *
 * Renders the 240×135 pixel-art canvas through a single-pass fragment shader:
 * - True 3D barrel curvature on all four edges & rounded CRT tube glass corners
 * - Recessed TV bezel with subtle ambient bounce reflection from the screen
 * - Radial RGB gun convergence (subtle chromatic fringing toward tube corners)
 * - 9-tap phosphor halation / bloom on lamps, fire, moon & lit windows
 * - Luminance-responsive beam scanlines (bright pixels bloom wider, anti-moiré)
 * - Fine physical-pixel RGB aperture grille with luminance compensation
 * - Curved glass specular highlight & subtle analog signal grain
 *
 * Cost: 1 fullscreen triangle-strip draw call (<0.2 ms GPU), zero CSS filters
 * or blend-mode layers. Gracefully returns null if WebGL is unavailable.
 */

const VERT_SRC = `
attribute vec2 a_pos;
varying vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`

const FRAG_SRC = `
precision highp float;

varying vec2 v_uv;

uniform sampler2D u_tex;
uniform vec2 u_res;       // Output canvas pixel resolution
uniform vec2 u_texRes;    // Source pixel-art resolution (240 x 135)
uniform float u_time;     // Seconds (0 when reduced motion)
uniform float u_grain;    // Extra analog grain (boosted subtly with vinyl)
uniform float u_motion;   // 1.0 normal, 0.0 reduced motion
uniform vec4 u_focus[2];  // Centers and radii of the spots where the guns converge (the captions)

// Signed distance to a rounded rectangle centered at origin
float sdRoundedBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

// Barrel distortion evoking a curved glass CRT cathode-ray tube (locate does the same for the pointer)
vec2 curveUV(vec2 uv) {
  vec2 c = uv * 2.0 - 1.0;
  // Slightly gentler curvature on portrait mobile so HUD stays spacious
  float portrait = step(u_res.x, u_res.y);
  vec2 bend = mix(vec2(5.4, 4.1), vec2(7.0, 5.8), portrait);
  vec2 off = abs(c.yx) / bend;
  c = c + c * off * off;
  // Slight zoom-in margin so curved tube bezel sits cleanly inside viewport
  c *= mix(1.032, 1.022, portrait);
  return c * 0.5 + 0.5;
}

// Map screen UV (0..1) into source 240x135 UV matching CSS object-fit: cover; object-position: 50% 45%
vec2 coverUV(vec2 uv) {
  float viewAspect = u_res.x / max(1.0, u_res.y);
  float texAspect = u_texRes.x / u_texRes.y;
  vec2 st = uv;
  if (viewAspect > texAspect) {
    float scale = texAspect / viewAspect;
    st.y = (uv.y - 0.45) * scale + 0.45;
  } else {
    float scale = viewAspect / texAspect;
    st.x = (uv.x - 0.5) * scale + 0.5;
  }
  // Flip Y because HTML canvas top-left maps to WebGL bottom-left
  return vec2(st.x, 1.0 - st.y);
}

// Sharp-yet-organic CRT horizontal beam sampling (crisp vertical pixel rows, warm horizontal phosphor)
vec3 sampleCRT(vec2 uv) {
  vec2 px = uv * u_texRes;
  vec2 i = floor(px);
  vec2 f = fract(px);
  // Crisp vertically, gently smooth horizontally like RGB analog video
  float sx = smoothstep(0.18, 0.82, f.x);
  float sy = smoothstep(0.38, 0.62, f.y);
  vec2 snapped = (i + vec2(sx, sy) + 0.5) / u_texRes;
  return texture2D(u_tex, clamp(snapped, vec2(0.002), vec2(0.998))).rgb;
}

// Fast 5-tap bilinear phosphor halation bloom (half the texture bandwidth of 9-tap via hardware linear filtering)
vec3 sampleBloom(vec2 uv) {
  vec2 stepPx = 1.45 / u_texRes;
  vec3 sum = texture2D(u_tex, clamp(uv, 0.0, 1.0)).rgb * 0.32;
  sum += texture2D(u_tex, clamp(uv + vec2( stepPx.x,  stepPx.y), 0.0, 1.0)).rgb * 0.17;
  sum += texture2D(u_tex, clamp(uv + vec2(-stepPx.x,  stepPx.y), 0.0, 1.0)).rgb * 0.17;
  sum += texture2D(u_tex, clamp(uv + vec2( stepPx.x, -stepPx.y), 0.0, 1.0)).rgb * 0.17;
  sum += texture2D(u_tex, clamp(uv + vec2(-stepPx.x, -stepPx.y), 0.0, 1.0)).rgb * 0.17;
  // Emphasize bright warm lights (lamps, fire, moon, windows, sunset)
  float luma = dot(sum, vec3(0.299, 0.587, 0.114));
  return sum * smoothstep(0.26, 0.85, luma);
}

// 0 inside a spot where the guns converge, 1 away from it
float outsideSpot(vec2 uv, vec4 spot) {
  return smoothstep(0.7, 1.2, length((uv - spot.xy) / spot.zw));
}

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

void main() {
  vec2 cuv = curveUV(v_uv);
  vec2 centered = cuv * 2.0 - 1.0;

  // Rounded CRT glass tube mask in curved space
  float cornerR = mix(0.095, 0.075, step(u_res.x, u_res.y));
  float tubeDist = sdRoundedBox(centered, vec2(0.995, 0.992), cornerR);

  // Outside the glass: dark matte TV plastic bezel catching soft screen light bounce!
  if (tubeDist > 0.0) {
    vec2 bounceUV = coverUV(clamp(cuv, 0.02, 0.98));
    vec3 screenEdge = texture2D(u_tex, bounceUV).rgb;
    float edgeGlow = exp(-tubeDist * 34.0);
    // Subtle dark recessed bezel lip & outer chassis shading
    float lip = smoothstep(0.014, 0.0, abs(tubeDist - 0.010));
    vec3 chassis = vec3(0.022, 0.020, 0.030);
    chassis += vec3(0.045, 0.042, 0.056) * lip;
    chassis += screenEdge * edgeGlow * 0.24;
    gl_FragColor = vec4(chassis, 1.0);
    return;
  }

  vec2 tuv = coverUV(cuv);

  // Radial RGB convergence offset (stronger near curved tube corners)
  vec2 rad = centered;
  float r2 = dot(rad, rad);
  vec2 chromaOff = rad * (0.0009 + 0.0024 * r2);
  // Strokes of one pixel would split into three colors, so the captions keep just a hint.
  chromaOff *= mix(0.1, 1.0, min(outsideSpot(cuv, u_focus[0]), outsideSpot(cuv, u_focus[1])));

  float r = sampleCRT(tuv + chromaOff).r;
  float g = sampleCRT(tuv).g;
  float b = sampleCRT(tuv - chromaOff).b;
  vec3 col = vec3(r, g, b);

  // Add warm phosphor halation bloom
  vec3 bloom = sampleBloom(tuv);
  col += bloom * 0.24;

  // One scanline per row of art, like a 240p signal: the beam is brightest in
  // the middle of the row and leaves a dark gap before the next one.
  float beam = 0.5 - 0.5 * cos(fract(tuv.y * u_texRes.y) * 6.2831853);
  // Fades out when a row is too small on screen to show a clean line.
  float scanVis = smoothstep(1.8, 3.2, u_res.y / u_texRes.y);
  float luma = dot(col, vec3(0.299, 0.587, 0.114));
  // Bright rows bloom into the gap, so lamps stay bright and night skies show the lines.
  float scanDepth = mix(0.58, 0.3, smoothstep(0.12, 0.85, luma)) * scanVis;
  col *= 1.0 - scanDepth * (1.0 - beam);

  // Subtle physical-pixel Trinitron RGB aperture grille
  float triad = mod(floor(gl_FragCoord.x), 3.0);
  vec3 mask = triad < 0.5
    ? vec3(1.07, 0.94, 0.95)
    : (triad < 1.5 ? vec3(0.95, 1.07, 0.95) : vec3(0.95, 0.95, 1.08));
  col *= mix(vec3(1.0), mask, 0.55);

  // Subtle warm CRT phosphor color boost + contrast curve
  col = pow(max(col, 0.0), vec3(0.94)) * 1.24;
  col *= vec3(1.02, 1.0, 0.98);

  // Whisper-subtle analog TV hum bar & fine signal grain (disabled in reduced motion)
  if (u_motion > 0.5) {
    float barY = fract(cuv.y - u_time * 0.11);
    float hum = smoothstep(0.0, 0.12, barY) * smoothstep(0.24, 0.12, barY);
    col += col * hum * 0.045;

    float n = hash12(floor(gl_FragCoord.xy * 0.5) + floor(u_time * 16.0) * 17.3) - 0.5;
    col += n * (0.018 + u_grain * 0.022);
  }

  // Curved glass studio specular highlight (soft curved crescent reflection top-left)
  vec2 glarePos = (cuv - vec2(0.20, 0.14)) * vec2(1.1, 2.2);
  float glare = exp(-dot(glarePos, glarePos) * 4.5) * 0.065;
  col += vec3(0.95, 0.97, 1.0) * glare;

  // Deep organic tube corner vignette + recessed bezel inner shadow right at glass edge
  float vig = 1.0 - smoothstep(0.32, 1.38, r2) * 0.38;
  float innerShadow = smoothstep(0.0, -0.055, tubeDist);
  float glassRim = smoothstep(-0.018, -0.002, tubeDist) * (1.0 - smoothstep(-0.003, 0.0, tubeDist));
  col *= vig * mix(0.22, 1.0, innerShadow);
  col += vec3(0.24, 0.25, 0.30) * glassRim * 0.35;

  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`

const compileShader = (gl: WebGLRenderingContext, type: number, source: string): WebGLShader | null => {
  const shader = gl.createShader(type)
  if (!shader) return null
  gl.shaderSource(shader, source)
  gl.compileShader(shader)
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader)
    return null
  }
  return shader
}

export interface CrtRenderer {
  render: (
    source: Uint8Array,
    sourceWidth: number,
    sourceHeight: number,
    timeSec: number,
    grain: number,
    reducedMotion: boolean,
  ) => void
  resize: (cssWidth: number, cssHeight: number) => void
  /** Keeps the colors together around this point, with these radii. All from 0 to 1. There are two of these spots. */
  focus: (spot: 0 | 1, x: number, y: number, radiusX: number, radiusY: number) => void
  /** Which point of the picture is seen through this point of the glass, both from 0 to 1. */
  locate: (x: number, y: number) => { x: number; y: number }
  dispose: () => void
}

/** Creates a lightweight WebGL CRT renderer bound to `canvas`, or null if unsupported. */
export const createCrtRenderer = (canvas: HTMLCanvasElement, onContextRestored?: () => void): CrtRenderer | null => {
  const gl = canvas.getContext('webgl', {
    alpha: false,
    antialias: false,
    depth: false,
    stencil: false,
    preserveDrawingBuffer: false,
    powerPreference: 'low-power',
  })
  if (!gl) return null

  const vert = compileShader(gl, gl.VERTEX_SHADER, VERT_SRC)
  const frag = compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SRC)
  if (!vert || !frag) return null

  const program = gl.createProgram()
  if (!program) return null
  gl.attachShader(program, vert)
  gl.attachShader(program, frag)
  gl.linkProgram(program)
  gl.deleteShader(vert)
  gl.deleteShader(frag)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program)
    return null
  }

  const buffer = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)

  const posLoc = gl.getAttribLocation(program, 'a_pos')
  const texLoc = gl.getUniformLocation(program, 'u_tex')
  const resLoc = gl.getUniformLocation(program, 'u_res')
  const texResLoc = gl.getUniformLocation(program, 'u_texRes')
  const timeLoc = gl.getUniformLocation(program, 'u_time')
  const grainLoc = gl.getUniformLocation(program, 'u_grain')
  const motionLoc = gl.getUniformLocation(program, 'u_motion')
  const focusLoc = gl.getUniformLocation(program, 'u_focus')

  const texture = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D, texture)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)

  // One program, one quad and one texture for the whole life of the context: bound once.
  gl.useProgram(program)
  gl.enableVertexAttribArray(posLoc)
  gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0)
  gl.uniform1i(texLoc, 0)
  // Nowhere, until there are captions.
  const spots = new Float32Array([-9, -9, 1, 1, -9, -9, 1, 1])
  gl.uniform4fv(focusLoc, spots)

  const handleContextLost = (event: Event) => {
    event.preventDefault()
  }
  const handleContextRestored = () => {
    onContextRestored?.()
  }
  canvas.addEventListener('webglcontextlost', handleContextLost)
  canvas.addEventListener('webglcontextrestored', handleContextRestored)

  let width = 1
  let height = 1
  let texW = 0
  let texH = 0

  const resize = (cssWidth: number, cssHeight: number) => {
    // Full density up to 2x: upscaling a smaller buffer would blur the scanlines away.
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const nextW = Math.max(1, Math.round(cssWidth * dpr))
    const nextH = Math.max(1, Math.round(cssHeight * dpr))
    if (nextW === width && nextH === height) return
    width = nextW
    height = nextH
    canvas.width = width
    canvas.height = height
    gl.viewport(0, 0, width, height)
    gl.uniform2f(resLoc, width, height)
  }

  const render = (
    source: Uint8Array,
    sourceWidth: number,
    sourceHeight: number,
    timeSec: number,
    grain: number,
    reducedMotion: boolean,
  ) => {
    if (gl.isContextLost()) return
    if (sourceWidth === texW && sourceHeight === texH) {
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, texW, texH, gl.RGBA, gl.UNSIGNED_BYTE, source)
    } else {
      texW = sourceWidth
      texH = sourceHeight
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, texW, texH, 0, gl.RGBA, gl.UNSIGNED_BYTE, source)
      gl.uniform2f(texResLoc, texW, texH)
    }

    gl.uniform1f(timeLoc, reducedMotion ? 0 : timeSec)
    gl.uniform1f(grainLoc, grain)
    gl.uniform1f(motionLoc, reducedMotion ? 0 : 1)

    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
  }

  const focus = (spot: 0 | 1, x: number, y: number, radiusX: number, radiusY: number) => {
    spots.set([x, 1 - y, radiusX, radiusY], spot * 4)
    gl.uniform4fv(focusLoc, spots)
  }

  /** The same as `curveUV` in the shader: change both. */
  const locate = (x: number, y: number) => {
    const portrait = height >= width
    const cx = x * 2 - 1
    const cy = y * 2 - 1
    const zoom = portrait ? 1.022 : 1.032
    const bentX = cx * (1 + (cy / (portrait ? 7 : 5.4)) ** 2) * zoom
    const bentY = cy * (1 + (cx / (portrait ? 5.8 : 4.1)) ** 2) * zoom
    return { x: bentX * 0.5 + 0.5, y: bentY * 0.5 + 0.5 }
  }

  const dispose = () => {
    canvas.removeEventListener('webglcontextlost', handleContextLost)
    canvas.removeEventListener('webglcontextrestored', handleContextRestored)
    gl.deleteTexture(texture)
    gl.deleteBuffer(buffer)
    gl.deleteProgram(program)
  }

  return { render, resize, focus, locate, dispose }
}
