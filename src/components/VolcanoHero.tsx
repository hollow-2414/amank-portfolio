'use client';

import { useEffect, useRef } from 'react';

export function VolcanoHero() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const gl = canvas.getContext('webgl', { alpha: false });
    let pointerX = 0.5;
    let pointerY = 0.5;
    let rafId = 0;
    let isVisible = true;
    let contextLost = false;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(canvas.clientWidth * dpr);
      canvas.height = Math.floor(canvas.clientHeight * dpr);
      if (gl && !contextLost) gl.viewport(0, 0, canvas.width, canvas.height);
    };

    resize();

    const onPointerMove = (e: PointerEvent) => {
      pointerX = e.clientX / Math.max(1, window.innerWidth);
      pointerY = 1.0 - e.clientY / Math.max(1, window.innerHeight);
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('resize', resize);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      contextLost = true;
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };
    canvas.addEventListener('webglcontextlost', onContextLost);

    if (!gl) {
      const ctx = canvas.getContext('2d');
      if (ctx) {
        const g = ctx.createRadialGradient(
          canvas.width * 0.5,
          canvas.height * 0.85,
          10,
          canvas.width * 0.5,
          canvas.height * 0.65,
          canvas.width * 0.7
        );
        g.addColorStop(0, '#ff6b2b');
        g.addColorStop(0.35, '#4d140e');
        g.addColorStop(1, '#070b08');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
      return () => {
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('resize', resize);
        canvas.removeEventListener('webglcontextlost', onContextLost);
      };
    }

    const vs = `attribute vec2 a_pos; void main(){ gl_Position = vec4(a_pos, 0.0, 1.0); }`;
    const fs = `
      precision highp float;
      uniform float u_time;
      uniform vec2 u_res;
      uniform vec2 u_mouse;

      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
      float noise(vec2 p){
        vec2 i = floor(p); vec2 f = fract(p);
        f = f*f*(3.0-2.0*f);
        return mix(mix(hash(i), hash(i+vec2(1.0,0.0)), f.x), mix(hash(i+vec2(0.0,1.0)), hash(i+vec2(1.0,1.0)), f.x), f.y);
      }
      float fbm(vec2 p){
        float v = 0.0, a = 0.5;
        for(int i=0;i<5;i++){ v += a * noise(p); p *= 2.04; a *= 0.5; }
        return v;
      }
      void main(){
        vec2 uv = gl_FragCoord.xy / u_res.xy;
        vec2 p = uv - 0.5;
        p.x *= u_res.x / u_res.y;
        float t = u_time * 0.22;
        vec2 m = (u_mouse - 0.5) * 0.14;

        float ridge = 0.28 + 0.18 * exp(-pow((p.x - m.x * 0.6) * 2.1, 2.0)) + 0.04 * fbm(vec2(p.x * 6.0, 1.2));
        float skyMask = smoothstep(ridge - 0.015, ridge + 0.02, uv.y);

        vec2 plumeUv = vec2(p.x * 2.4 - m.x, uv.y * 2.2 - t * 0.9);
        float plume = fbm(plumeUv + fbm(plumeUv + vec2(0.0, -t)));
        float centerGlow = exp(-pow((p.x - m.x * 0.5) * 2.6, 2.0)) * smoothstep(0.95, 0.18, uv.y);

        float veins = smoothstep(0.56, 0.78, fbm(vec2(p.x * 7.5, uv.y * 6.5 - t * 0.35))) * (1.0 - skyMask) * smoothstep(0.02, 0.38, uv.y);

        vec3 obsidian = vec3(0.027, 0.043, 0.031);
        vec3 crimson = vec3(0.58, 0.09, 0.06);
        vec3 ember = vec3(1.0, 0.42, 0.12);
        vec3 amber = vec3(1.0, 0.72, 0.26);

        vec3 sky = mix(obsidian, crimson * 0.95, plume * centerGlow * 1.35);
        sky += ember * pow(max(0.0, plume * centerGlow), 2.1) * 1.15;
        sky += amber * pow(max(0.0, plume * centerGlow), 3.6) * 0.8;

        vec3 rock = obsidian * 0.9 + mix(crimson, ember, veins) * veins * 1.45;
        vec3 col = mix(rock, sky, skyMask);

        vec2 sparkUv = vec2(uv.x * 26.0, uv.y * 16.0 - t * 3.8);
        vec2 sid = floor(sparkUv);
        float sp = step(0.978, hash(sid)) * smoothstep(0.32, 0.0, length(fract(sparkUv) - 0.5));
        col += amber * sp * centerGlow * 1.5;

        float vig = 1.0 - smoothstep(0.35, 1.05, length(p * vec2(0.85, 1.05)));
        col = mix(obsidian, col, 0.65 + 0.35 * vig);
        col = mix(obsidian, col, smoothstep(0.0, 0.16, uv.y));
        gl_FragColor = vec4(col, 1.0);
      }
    `;

    const compile = (type: number, src: string) => {
      const s = gl.createShader(type);
      if (!s) return null;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
        gl.deleteShader(s);
        return null;
      }
      return s;
    };

    const vShader = compile(gl.VERTEX_SHADER, vs);
    const fShader = compile(gl.FRAGMENT_SHADER, fs);
    let prog: WebGLProgram | null = null;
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

    if (!prog) {
      return () => {
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('resize', resize);
        canvas.removeEventListener('webglcontextlost', onContextLost);
      };
    }

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const aPos = gl.getAttribLocation(prog, 'a_pos');
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
    const uTime = gl.getUniformLocation(prog, 'u_time');
    const uRes = gl.getUniformLocation(prog, 'u_res');
    const uMouse = gl.getUniformLocation(prog, 'u_mouse');

    const start = performance.now();
    const draw = (now: number) => {
      if (contextLost || !isVisible) {
        rafId = 0;
        return;
      }
      if (document.visibilityState === 'visible' && prog) {
        gl.uniform1f(uTime, prefersReduced ? 1.2 : (now - start) / 1000);
        gl.uniform2f(uRes, canvas.width, canvas.height);
        gl.uniform2f(uMouse, pointerX, pointerY);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      if (!prefersReduced) rafId = window.requestAnimationFrame(draw);
    };

    const obs = new IntersectionObserver(
      (entries) => {
        isVisible = entries[0]?.isIntersecting ?? true;
        if (isVisible && !prefersReduced && !rafId && !contextLost) {
          rafId = window.requestAnimationFrame(draw);
        }
      },
      { threshold: 0.01 }
    );
    obs.observe(canvas);

    rafId = window.requestAnimationFrame(draw);

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      obs.disconnect();
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('resize', resize);
      canvas.removeEventListener('webglcontextlost', onContextLost);
    };
  }, []);

  return <canvas id="volcanoCanvas" ref={canvasRef} aria-hidden="true" />;
}
