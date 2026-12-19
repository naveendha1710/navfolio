import { Renderer, Program, Mesh, Triangle } from 'ogl';
import React, { useEffect, useRef, useMemo, useCallback, memo } from 'react';

type Vec2 = [number, number];

export interface FaultyTerminalProps extends React.HTMLAttributes<HTMLDivElement> {
  scale?: number;
  gridMul?: Vec2;
  digitSize?: number;
  timeScale?: number;
  pause?: boolean;
  lowPower?: boolean;
  scanlineIntensity?: number;
  glitchAmount?: number;
  flickerAmount?: number;
  noiseAmp?: number;
  chromaticAberration?: number;
  dither?: number | boolean;
  curvature?: number;
  tint?: string;
  mouseReact?: boolean;
  mouseStrength?: number;
  dpr?: number;
  pageLoadAnimation?: boolean;
  brightness?: number;
}

const vertexShader = `
attribute vec2 position;
attribute vec2 uv;
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position, 0.0, 1.0);
}
`;

const fragmentShader = `
precision mediump float;

varying vec2 vUv;

uniform float iTime;
uniform vec3  iResolution;
uniform float uScale;

uniform vec2  uGridMul;
uniform float uDigitSize;
uniform float uScanlineIntensity;
uniform float uGlitchAmount;
uniform float uFlickerAmount;
uniform float uNoiseAmp;
uniform float uChromaticAberration;
uniform float uDither;
uniform float uCurvature;
uniform vec3  uTint;
uniform vec2  uMouse;
uniform float uMouseStrength;
uniform float uUseMouse;
uniform float uPageLoadProgress;
uniform float uUsePageLoadAnimation;
uniform float uBrightness;

float time;

float hash21(vec2 p){
  p = fract(p * 234.56);
  p += dot(p, p + 34.56);
  return fract(p.x * p.y);
}

float noise(vec2 p)
{
  return sin(p.x * 10.0) * sin(p.y * (3.0 + sin(time * 0.090909))) + 0.2; 
}

mat2 rotate(float angle)
{
  float c = cos(angle);
  float s = sin(angle);
  return mat2(c, -s, s, c);
}

float fbm(vec2 p)
{
  p *= 1.1;
  float f = 0.0;
  float amp = 0.5 * uNoiseAmp;
  
  mat2 modify0 = rotate(time * 0.02);
  f += amp * noise(p);
  p = modify0 * p * 2.0;
  amp *= 0.454545;
  
  mat2 modify1 = rotate(time * 0.02);
  f += amp * noise(p);
  p = modify1 * p * 2.0;
  amp *= 0.454545;
  
  mat2 modify2 = rotate(time * 0.08);
  f += amp * noise(p);
  
  return f;
}

float pattern(vec2 p, out vec2 q, out vec2 r) {
  vec2 offset1 = vec2(1.0);
  vec2 offset0 = vec2(0.0);
  mat2 rot01 = rotate(0.1 * time);
  mat2 rot1 = rotate(0.1);
  
  q = vec2(fbm(p + offset1), fbm(rot01 * p + offset1));
  r = vec2(fbm(rot1 * q + offset0), fbm(q + offset0));
  return fbm(p + r);
}

float digit(vec2 p){
    vec2 grid = uGridMul * 15.0;
    vec2 s = floor(p * grid) / grid;
    p = p * grid;
    vec2 q, r;
    float intensity = pattern(s * 0.1, q, r) * 1.3 - 0.03;
    
    if(uUseMouse > 0.5){
        vec2 mouseWorld = uMouse * uScale;
        float distToMouse = distance(s, mouseWorld);
        float mouseInfluence = exp(-distToMouse * 8.0) * uMouseStrength * 10.0;
        intensity += mouseInfluence;
        
        float ripple = sin(distToMouse * 20.0 - iTime * 5.0) * 0.1 * mouseInfluence;
        intensity += ripple;
    }
    
    if(uUsePageLoadAnimation > 0.5){
        float cellRandom = fract(sin(dot(s, vec2(12.9898, 78.233))) * 43758.5453);
        float cellDelay = cellRandom * 0.8;
        float cellProgress = clamp((uPageLoadProgress - cellDelay) / 0.2, 0.0, 1.0);
        
        float fadeAlpha = smoothstep(0.0, 1.0, cellProgress);
        intensity *= fadeAlpha;
    }
    
    p = fract(p);
    p *= uDigitSize;
    
    float px5 = p.x * 5.0;
    float py5 = (1.0 - p.y) * 5.0;
    float x = fract(px5);
    float y = fract(py5);
    
    float i = floor(py5) - 2.0;
    float j = floor(px5) - 2.0;
    float n = i * i + j * j;
    float f = n * 0.0625;
    
    float isOn = step(0.1, intensity - f);
    float brightness = isOn * (0.2 + y * 0.8) * (0.75 + x * 0.25);
    
    return step(0.0, p.x) * step(p.x, 1.0) * step(0.0, p.y) * step(p.y, 1.0) * brightness;
}

float onOff(float a, float b, float c)
{
  return step(c, sin(iTime + a * cos(iTime * b))) * uFlickerAmount;
}

float displace(vec2 look)
{
    float y = look.y - mod(iTime * 0.25, 1.0);
    float window = 1.0 / (1.0 + 50.0 * y * y);
    return sin(look.y * 20.0 + iTime) * 0.0125 * onOff(4.0, 2.0, 0.8) * (1.0 + cos(iTime * 60.0)) * window;
}

vec3 getColor(vec2 p){
    
    float bar = step(mod(p.y + time * 20.0, 1.0), 0.2) * 0.4 + 1.0;
    bar *= uScanlineIntensity;
    
    float displacement = displace(p);
    p.x += displacement;

    if (uGlitchAmount != 1.0) {
      float extra = displacement * (uGlitchAmount - 1.0);
      p.x += extra;
    }

    float middle = digit(p);
    
    const float off = 0.002;
    float sum = digit(p + vec2(-off, -off)) + digit(p + vec2(0.0, -off)) + digit(p + vec2(off, -off)) +
                digit(p + vec2(-off, 0.0)) + digit(p + vec2(0.0, 0.0)) + digit(p + vec2(off, 0.0)) +
                digit(p + vec2(-off, off)) + digit(p + vec2(0.0, off)) + digit(p + vec2(off, off));
    
    vec3 baseColor = vec3(0.9) * middle + sum * 0.1 * vec3(1.0) * bar;
    return baseColor;
}

vec2 barrel(vec2 uv){
  vec2 c = uv * 2.0 - 1.0;
  float r2 = dot(c, c);
  c *= 1.0 + uCurvature * r2;
  return c * 0.5 + 0.5;
}

void main() {
    time = iTime * 0.333333;
    vec2 uv = vUv;

    if(uCurvature != 0.0){
      uv = barrel(uv);
    }
    
    vec2 p = uv * uScale;
    vec3 col = getColor(p);

    if(uChromaticAberration != 0.0){
      vec2 ca = vec2(uChromaticAberration) / iResolution.xy;
      col.r = getColor(p + ca).r;
      col.b = getColor(p - ca).b;
    }

    col *= uTint;
    col *= uBrightness;

    if(uDither > 0.0){
      float rnd = hash21(gl_FragCoord.xy);
      col += (rnd - 0.5) * (uDither * 0.003922);
    }

    gl_FragColor = vec4(col, 1.0);
}
`;

function hexToRgb(hex: string): [number, number, number] {
  let h = hex.replace('#', '').trim();
  if (h.length === 3)
    h = h
      .split('')
      .map(c => c + c)
      .join('');
  const num = parseInt(h.slice(0, 6), 16) || 0xffffff;
  return [((num >> 16) & 255) / 255, ((num >> 8) & 255) / 255, (num & 255) / 255];
}

function FaultyTerminal({
  scale = 2.2,
  gridMul = [2, 1],
  digitSize = 1.6,
  timeScale = 1,
  pause = false,
  lowPower = false,
  scanlineIntensity = 1,
  glitchAmount = 1,
  flickerAmount = 1,
  noiseAmp = 1,
  chromaticAberration = 0,
  dither = 0,
  curvature = 0.17,
  tint = '#a43c6f',
  mouseReact = true,
  mouseStrength = 0.4,
  dpr,
  pageLoadAnimation = false,
  brightness = 0.7,
  className = '',
  style,
  ...rest
}: FaultyTerminalProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const programRef = useRef<Program | null>(null);
  const rendererRef = useRef<Renderer | null>(null);
  const meshRef = useRef<Mesh | null>(null);
  const resizeRef = useRef<(() => void) | null>(null);
  const updateLoopRef = useRef<((t: number) => void) | null>(null);

  const mouseRef = useRef({ x: 0.5, y: 0.5 });
  const smoothMouseRef = useRef({ x: 0.5, y: 0.5 });
  const rafRef = useRef<number>(0);
  const loadAnimationStartRef = useRef<number>(0);
  const simTimeRef = useRef<number>(Math.random() * 100);
  const lastFrameMsRef = useRef<number>(0);
  const lastRenderMsRef = useRef<number>(0);

  const effectiveDpr = useMemo(() => {
    const cap = lowPower ? 0.75 : 1;
    const device = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    return dpr !== undefined ? Math.min(dpr, cap) : Math.min(device, cap);
  }, [dpr, lowPower]);

  const pauseRef = useRef(pause);
  const lowPowerRef = useRef(lowPower);
  const timeScaleRef = useRef(timeScale);
  const pageLoadAnimationRef = useRef(pageLoadAnimation);
  const effectiveDprRef = useRef(effectiveDpr);

  pauseRef.current = pause;
  lowPowerRef.current = lowPower;
  timeScaleRef.current = timeScale;
  pageLoadAnimationRef.current = pageLoadAnimation;
  effectiveDprRef.current = effectiveDpr;

  const tintVec = useMemo(() => hexToRgb(tint), [tint]);
  const ditherValue = useMemo(() => (typeof dither === 'boolean' ? (dither ? 1 : 0) : dither), [dither]);

  const handleMouseMove = useCallback((e: MouseEvent) => {
    if (pauseRef.current) return;
    const ctn = containerRef.current;
    if (!ctn) return;
    const rect = ctn.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    const x = (e.clientX - rect.left) / rect.width;
    const y = 1 - (e.clientY - rect.top) / rect.height;
    mouseRef.current = { x, y };
  }, []);

  // WebGL Renderer Setup (Mounted once per mouseReact setting)
  useEffect(() => {
    const ctn = containerRef.current;
    if (!ctn) return;

    let renderer: Renderer;
    try {
      renderer = new Renderer({
        dpr: effectiveDprRef.current,
        alpha: false,
        antialias: false,
        depth: false,
        stencil: false,
        powerPreference: 'high-performance',
      });
    } catch (err) {
      console.warn('[FaultyTerminal] ❌ WebGL initialize error:', err);
      return;
    }

    rendererRef.current = renderer;
    const gl = renderer.gl;
    gl.clearColor(0.02, 0.03, 0.05, 1);

    const geometry = new Triangle(gl);

    const initialW = ctn.offsetWidth || window.innerWidth || 800;
    const initialH = ctn.offsetHeight || window.innerHeight || 600;
    const initialAspect = initialH > 0 ? initialW / initialH : 1;

    const program = new Program(gl, {
      vertex: vertexShader,
      fragment: fragmentShader,
      uniforms: {
        iTime: { value: simTimeRef.current },
        iResolution: {
          value: new Float32Array([gl.canvas.width || initialW, gl.canvas.height || initialH, initialAspect])
        },
        uScale: { value: scale },
        uGridMul: { value: new Float32Array(gridMul) },
        uDigitSize: { value: digitSize },
        uScanlineIntensity: { value: scanlineIntensity },
        uGlitchAmount: { value: glitchAmount },
        uFlickerAmount: { value: flickerAmount },
        uNoiseAmp: { value: noiseAmp },
        uChromaticAberration: { value: chromaticAberration },
        uDither: { value: ditherValue },
        uCurvature: { value: curvature },
        uTint: { value: new Float32Array(tintVec) },
        uMouse: {
          value: new Float32Array([smoothMouseRef.current.x, smoothMouseRef.current.y])
        },
        uMouseStrength: { value: mouseStrength },
        uUseMouse: { value: mouseReact ? 1 : 0 },
        uPageLoadProgress: { value: pageLoadAnimation ? 0 : 1 },
        uUsePageLoadAnimation: { value: pageLoadAnimation ? 1 : 0 },
        uBrightness: { value: brightness }
      }
    });
    programRef.current = program;

    const mesh = new Mesh(gl, { geometry, program });
    meshRef.current = mesh;

    function resize() {
      if (!ctn || !renderer || !programRef.current) return;
      renderer.dpr = effectiveDprRef.current;
      const width = ctn.offsetWidth || window.innerWidth || 800;
      const height = ctn.offsetHeight || window.innerHeight || 600;
      renderer.setSize(width, height);

      const aspect = height > 0 ? width / height : 1;
      const resUniform = programRef.current.uniforms.iResolution.value as Float32Array;
      resUniform[0] = gl.canvas.width || width;
      resUniform[1] = gl.canvas.height || height;
      resUniform[2] = aspect;
    }
    resizeRef.current = resize;

    const resizeObserver = new ResizeObserver(() => {
      resize();
      if (pauseRef.current && meshRef.current) {
        try {
          renderer.render({ scene: meshRef.current });
        } catch {
          // silent render catch
        }
      }
    });
    resizeObserver.observe(ctn);
    resize();

    const update = (t: number) => {
      if (pauseRef.current) {
        rafRef.current = 0;
        return;
      }

      rafRef.current = requestAnimationFrame(update);

      const minFrameTime = lowPowerRef.current ? 1000 / 30 : 0;
      if (minFrameTime > 0 && lastRenderMsRef.current > 0 && t - lastRenderMsRef.current < minFrameTime) {
        return;
      }

      const rawDeltaMs = lastFrameMsRef.current > 0 ? t - lastFrameMsRef.current : 16.67;
      const clampedDeltaSec = Math.min(Math.max(rawDeltaMs, 0), 50) * 0.001;
      lastFrameMsRef.current = t;
      lastRenderMsRef.current = t;

      if (pageLoadAnimationRef.current && loadAnimationStartRef.current === 0) {
        loadAnimationStartRef.current = t;
      }

      simTimeRef.current += clampedDeltaSec * timeScaleRef.current;
      program.uniforms.iTime.value = simTimeRef.current;

      if (pageLoadAnimationRef.current && loadAnimationStartRef.current > 0) {
        const animationDuration = 2000;
        const animationElapsed = t - loadAnimationStartRef.current;
        const progress = Math.min(animationElapsed / animationDuration, 1);
        program.uniforms.uPageLoadProgress.value = progress;
      }

      if (mouseReact) {
        const dampingFactor = 0.08;
        const smoothMouse = smoothMouseRef.current;
        const mouse = mouseRef.current;
        smoothMouse.x += (mouse.x - smoothMouse.x) * dampingFactor;
        smoothMouse.y += (mouse.y - smoothMouse.y) * dampingFactor;

        const mouseUniform = program.uniforms.uMouse.value as Float32Array;
        mouseUniform[0] = smoothMouse.x;
        mouseUniform[1] = smoothMouse.y;
      }

      try {
        renderer.render({ scene: mesh });
      } catch {
        // silent render loop catch
      }
    };
    updateLoopRef.current = update;

    ctn.appendChild(gl.canvas);

    if (pauseRef.current) {
      try {
        renderer.render({ scene: mesh });
      } catch {
        // silent render catch
      }
    } else {
      rafRef.current = requestAnimationFrame(update);
    }

    if (mouseReact) window.addEventListener('mousemove', handleMouseMove, { passive: true });

    return () => {
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = 0;
      }
      updateLoopRef.current = null;
      resizeRef.current = null;
      meshRef.current = null;
      rendererRef.current = null;
      programRef.current = null;
      resizeObserver.disconnect();
      window.removeEventListener('mousemove', handleMouseMove);
      if (gl.canvas.parentElement === ctn) ctn.removeChild(gl.canvas);
      loadAnimationStartRef.current = 0;
      lastFrameMsRef.current = 0;
      lastRenderMsRef.current = 0;
    };
  }, [handleMouseMove, mouseReact]);

  // True pause/resume control without tearing down WebGL context or stacking rAF loops
  useEffect(() => {
    pauseRef.current = pause;
    if (pause) {
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = 0;
      }
      lastFrameMsRef.current = 0;
      lastRenderMsRef.current = 0;
    } else if (updateLoopRef.current && rafRef.current === 0) {
      lastFrameMsRef.current = 0;
      lastRenderMsRef.current = 0;
      rafRef.current = requestAnimationFrame(updateLoopRef.current);
    }
  }, [pause]);

  // Resize cleanly when lowPower / effectiveDpr toggles
  useEffect(() => {
    effectiveDprRef.current = effectiveDpr;
    const renderer = rendererRef.current;
    const mesh = meshRef.current;
    if (!renderer || !resizeRef.current) return;
    renderer.dpr = effectiveDpr;
    resizeRef.current();
    if (mesh) {
      try {
        renderer.render({ scene: mesh });
      } catch {
        // silent render catch
      }
    }
  }, [effectiveDpr]);

  // Dynamic Uniform Updates (Re-apply immediately on HMR or Prop Change)
  useEffect(() => {
    const program = programRef.current;
    if (!program) return;

    program.uniforms.uScale.value = scale;
    program.uniforms.uGridMul.value = new Float32Array(gridMul);
    program.uniforms.uDigitSize.value = digitSize;
    program.uniforms.uScanlineIntensity.value = scanlineIntensity;
    program.uniforms.uGlitchAmount.value = glitchAmount;
    program.uniforms.uFlickerAmount.value = flickerAmount;
    program.uniforms.uNoiseAmp.value = noiseAmp;
    program.uniforms.uChromaticAberration.value = chromaticAberration;
    program.uniforms.uDither.value = ditherValue;
    program.uniforms.uCurvature.value = curvature;
    program.uniforms.uTint.value = new Float32Array(tintVec);
    program.uniforms.uMouseStrength.value = mouseStrength;
    program.uniforms.uUseMouse.value = mouseReact ? 1 : 0;
    program.uniforms.uPageLoadProgress.value = pageLoadAnimation ? 0 : 1;
    program.uniforms.uUsePageLoadAnimation.value = pageLoadAnimation ? 1 : 0;
    program.uniforms.uBrightness.value = brightness;
  }, [
    scale,
    gridMul,
    digitSize,
    scanlineIntensity,
    glitchAmount,
    flickerAmount,
    noiseAmp,
    chromaticAberration,
    ditherValue,
    curvature,
    tintVec,
    mouseReact,
    mouseStrength,
    pageLoadAnimation,
    brightness
  ]);

  return (
    <div ref={containerRef} className={`w-full h-full relative overflow-hidden ${className}`} style={style} {...rest} />
  );
}

// Memo-wrap — FaultyTerminal props are stable from App.tsx, preventing expensive WebGL re-init
export default memo(FaultyTerminal as React.FC<FaultyTerminalProps>);
