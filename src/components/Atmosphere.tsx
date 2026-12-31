'use client';

import { useEffect, useRef } from 'react';

export function Atmosphere() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let w = 0;
    let h = 0;
    let dpr = 1;
    let rafId = 0;
    let pointerX = 0.5;
    let pointerY = 0.5;
    let scrollRatio = 0;

    const count = window.innerWidth < 768 ? 55 : 105;
    const particles: Array<{
      x: number;
      y: number;
      r: number;
      vx: number;
      vy: number;
      alpha: number;
      phase: number;
      depth: number;
    }> = [];

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();

    for (let i = 0; i < count; i++) {
      particles.push({
        x: Math.random() * w,
        y: Math.random() * h,
        r: 0.8 + Math.random() * 2.1,
        vx: (Math.random() - 0.5) * 0.28,
        vy: -0.08 - Math.random() * 0.22,
        alpha: 0.18 + Math.random() * 0.48,
        phase: Math.random() * Math.PI * 2,
        depth: 0.4 + Math.random() * 0.9,
      });
    }

    const onPointerMove = (e: PointerEvent) => {
      pointerX = e.clientX / Math.max(1, window.innerWidth);
      pointerY = 1.0 - e.clientY / Math.max(1, window.innerHeight);
    };

    const onScroll = () => {
      const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      scrollRatio = window.scrollY / max;
    };

    const draw = (t: number) => {
      if (document.visibilityState === 'visible') {
        ctx.clearRect(0, 0, w, h);
        const mx = pointerX * w;
        const my = (1 - pointerY) * h;
        const sy = scrollRatio * 140;

        for (const p of particles) {
          if (!prefersReduced) {
            p.x += p.vx + Math.sin(t * 0.0006 + p.phase) * 0.12;
            p.y += p.vy;
            const dx = p.x - mx;
            const dy = p.y - my;
            const d = Math.hypot(dx, dy);
            if (d < 120 && d > 0) {
              p.x += (dx / d) * 0.45;
              p.y += (dy / d) * 0.45;
            }
            if (p.y < -20) p.y = h + 20;
            if (p.x < -20) p.x = w + 20;
            if (p.x > w + 20) p.x = -20;
          }

          const twinkle = prefersReduced ? 1 : 0.65 + 0.35 * Math.sin(t * 0.0018 + p.phase);
          const py = (p.y - sy * p.depth + h * 4) % h;
          ctx.beginPath();
          ctx.arc(p.x, py, p.r * p.depth, 0, Math.PI * 2);
          ctx.fillStyle =
            p.depth > 0.95
              ? `rgba(244, 245, 238, ${p.alpha * twinkle})`
              : `rgba(143, 166, 150, ${p.alpha * twinkle})`;
          ctx.fill();
        }
      }

      if (!prefersReduced) {
        rafId = window.requestAnimationFrame(draw);
      }
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible' && !prefersReduced && !rafId) {
        rafId = window.requestAnimationFrame(draw);
      } else if (document.visibilityState !== 'visible' && rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const onResize = () => {
      resize();
      if (prefersReduced) draw(0);
    };

    window.addEventListener('resize', onResize);
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    document.addEventListener('visibilitychange', onVisibilityChange);

    onScroll();
    rafId = window.requestAnimationFrame(draw);

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('scroll', onScroll);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, []);

  return <canvas id="particlesCanvas" ref={canvasRef} aria-hidden="true" />;
}
