'use client';

import { useEffect, useRef, useState } from 'react';

type LiquidIntroProps = {
  onReveal: () => void;
};

export function LiquidIntro({ onReveal }: LiquidIntroProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const counterRef = useRef<HTMLSpanElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const exitTimerRef = useRef<number | null>(null);
  const [isReady, setIsReady] = useState(false);
  const [isExiting, setIsExiting] = useState(false);

  const stateRef = useRef({
    progress: 0,
    target: 0,
    auto: true,
    hidden: false,
    startTime: 0,
  });

  useEffect(() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      stateRef.current.hidden = true;
      onReveal();
      return;
    }

    const readyTimer = window.setTimeout(() => setIsReady(true), 60);
    const canvas = canvasRef.current;
    if (!canvas) return () => window.clearTimeout(readyTimer);

    const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: false });
    let pointerX = 0.5;
    let pointerY = 0.5;
    let rafId = 0;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(window.innerWidth * dpr);
      canvas.height = Math.floor(window.innerHeight * dpr);
      if (gl) gl.viewport(0, 0, canvas.width, canvas.height);
    };
    resize();
    window.addEventListener('resize', resize);

    const onPointerMove = (e: PointerEvent) => {
      pointerX = e.clientX / Math.max(1, window.innerWidth);
      pointerY = 1.0 - e.clientY / Math.max(1, window.innerHeight);
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    let prog: WebGLProgram | null = null;
    let uTime: WebGLUniformLocation | null = null;
    let uRes: WebGLUniformLocation | null = null;
    let uProgress: WebGLUniformLocation | null = null;
    let uMouse: WebGLUniformLocation | null = null;

    if (gl) {
      const vs = `attribute vec2 a_pos; void main(){ gl_Position = vec4(a_pos, 0.0, 1.0); }`;
      const fs = `
        precision highp float;
        uniform float u_time;
        uniform vec2 u_res;
        uniform float u_progress;
        uniform vec2 u_mouse;

        float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453123); }
        float noise(vec2 p){
          vec2 i = floor(p); vec2 f = fract(p);
          f = f*f*(3.0-2.0*f);
          float a = hash(i), b = hash(i+vec2(1.0,0.0));
          float c = hash(i+vec2(0.0,1.0)), d = hash(i+vec2(1.0,1.0));
          return mix(mix(a,b,f.x), mix(c,d,f.x), f.y);
        }
        float fbm(vec2 p){
          float v = 0.0, a = 0.5;
          mat2 m = mat2(0.8, 0.6, -0.6, 0.8);
          for(int i=0;i<6;i++){ v += a * noise(p); p = m * p * 2.02; a *= 0.5; }
          return v;
        }
        void main(){
          vec2 uv = gl_FragCoord.xy / u_res.xy;
          vec2 p = (uv - 0.5) * vec2(u_res.x/u_res.y, 1.0);
          vec2 m = (u_mouse - 0.5) * 0.35;
          float t = u_time * 0.14;
          vec2 q = vec2(fbm(p + vec2(0.0, t) + m), fbm(p + vec2(5.2, 1.3 - t)));
          float n = fbm(p * 1.45 + 2.1 * q + vec2(0.0, -t * 0.7));
          float dist = length(p) * 0.85;
          float edge = u_progress * 1.65 - dist * 0.55;
          float alpha = smoothstep(edge - 0.18, edge + 0.22, n);
          float rim = smoothstep(0.08, 0.0, abs(n - edge)) * (1.0 - u_progress * 0.6);
          vec3 darkBase = vec3(0.043, 0.071, 0.055);
          vec3 sageMid = vec3(0.22, 0.30, 0.25);
          vec3 rimGlow = vec3(0.92, 0.94, 0.90);
          vec3 col = mix(darkBase, sageMid, smoothstep(0.25, 0.85, n)) + rimGlow * rim * 0.45;
          gl_FragColor = vec4(col, alpha);
        }
      `;

      const compile = (type: number, shaderSrc: string) => {
        const s = gl.createShader(type);
        if (!s) return null;
        gl.shaderSource(s, shaderSrc);
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
          gl.deleteShader(s);
          return null;
        }
        return s;
      };

      const vShader = compile(gl.VERTEX_SHADER, vs);
      const fShader = compile(gl.FRAGMENT_SHADER, fs);
      if (vShader && fShader) {
        prog = gl.createProgram();
        if (prog) {
          gl.attachShader(prog, vShader);
          gl.attachShader(prog, fShader);
          gl.linkProgram(prog);
          if (gl.getProgramParameter(prog, gl.LINK_STATUS)) {
            gl.useProgram(prog);
          } else {
            prog = null;
          }
        }
      }

      if (prog) {
        const buf = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, buf);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
        const aPos = gl.getAttribLocation(prog, 'a_pos');
        gl.enableVertexAttribArray(aPos);
        gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
        uTime = gl.getUniformLocation(prog, 'u_time');
        uRes = gl.getUniformLocation(prog, 'u_res');
        uProgress = gl.getUniformLocation(prog, 'u_progress');
        uMouse = gl.getUniformLocation(prog, 'u_mouse');
      }
    }

    stateRef.current.startTime = performance.now();

    const tick = (now: number) => {
      const st = stateRef.current;
      if (document.visibilityState === 'visible') {
        const elapsed = (now - st.startTime) / 1000;
        if (st.auto) {
          const pct = Math.min(100, Math.floor((elapsed / 2.6) * 100));
          if (counterRef.current) counterRef.current.textContent = String(pct).padStart(2, '0');
          if (barRef.current) barRef.current.style.width = `${pct}%`;
          if (elapsed > 2.6) {
            st.auto = false;
            st.target = 1;
          }
        }
        st.progress += (st.target - st.progress) * (st.target === 1 ? 0.14 : 0.055);
        if (st.target === 1 && st.progress > 0.88 && !st.hidden) {
          st.hidden = true;
          setIsExiting(true);
          exitTimerRef.current = window.setTimeout(onReveal, 560);
        }
        if (!st.hidden && gl && prog) {
          gl.uniform1f(uTime, elapsed);
          gl.uniform2f(uRes, canvas.width, canvas.height);
          gl.uniform1f(uProgress, st.progress);
          gl.uniform2f(uMouse, pointerX, pointerY);
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        } else if (!st.hidden && !gl) {
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            ctx.fillStyle = `rgba(11,18,14,${1 - st.progress})`;
            ctx.fillRect(0, 0, canvas.width, canvas.height);
          }
        }
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.clearTimeout(readyTimer);
      if (rafId) window.cancelAnimationFrame(rafId);
      if (exitTimerRef.current) window.clearTimeout(exitTimerRef.current);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
    };
  }, [onReveal]);

  const handleEnter = () => {
    setIsExiting(true);
    stateRef.current.auto = false;
    stateRef.current.target = 1;
  };

  const handleSkip = () => {
    stateRef.current.progress = 1;
    stateRef.current.target = 1;
    stateRef.current.auto = false;
    stateRef.current.hidden = true;
    onReveal();
  };

  return (
    <div
      id="smoke-entrance"
      className={[isReady && 'is-ready', isExiting && 'is-exiting'].filter(Boolean).join(' ') || undefined}
      role="dialog"
      aria-label="Portfolio Entrance"
    >
      <canvas id="smokeCanvas" ref={canvasRef} aria-hidden="true" />
      <div
        className="entrance-ui"
        style={
          isExiting
            ? { opacity: 0, transform: 'translateY(-10px)', pointerEvents: 'none' }
            : undefined
        }
      >
        <div className="entrance-meta">
          <span>EST. 2024 — DEHRADUN, INDIA</span>
          <span id="entranceCounter" ref={counterRef}>00</span>
        </div>
        <div className="entrance-wordmark" aria-label="AMAN KR">
          {Array.from('AMAN KR', (letter, idx) => (
            <span
              key={letter + idx}
              className="entrance-letter"
              style={{ transitionDelay: `${0.05 + idx * 0.07}s` }}
            >
              {letter === ' ' ? '\u00a0' : letter}
            </span>
          ))}
        </div>
        <div className="entrance-sub">
          I build systems that don&apos;t just work—they make sense.
        </div>
        <div className="entrance-bar-wrap">
          <div className="entrance-bar-fill" id="entranceBar" ref={barRef} />
        </div>
        <div className="entrance-actions">
          <button type="button" className="btn-pill btn-primary" id="enterBtn" onClick={handleEnter} autoFocus>
            Enter Portfolio
          </button>
          <button type="button" className="btn-ghost" id="skipBtn" onClick={handleSkip}>
            Skip / Esc
          </button>
        </div>
      </div>
    </div>
  );
}
