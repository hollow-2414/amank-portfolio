'use client';

import { useEffect, useRef } from 'react';

const clamp = (value: number, min = 0, max = 1) => Math.min(max, Math.max(min, value));
const blend = (start: number, end: number, amount: number) => start + (end - start) * amount;

export function HeroInk() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const art = canvas?.parentElement;
    const hero = art?.closest<HTMLElement>('#home');
    const context = canvas?.getContext('2d');
    if (!canvas || !art || !hero || !context) return;

    const desktop = matchMedia('(min-width: 761px) and (hover: hover) and (pointer: fine)');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const pointer = { x: 0, y: 0, active: false };
    let width = 0;
    let height = 0;
    let anchorX = 0;
    let anchorY = 0;
    let x = 0;
    let y = 0;
    let intensity = 0;
    let handProgress = 0;
    let visible = false;
    let frame = 0;
    let previousTime = 0;

    const resize = () => {
      const bounds = art.getBoundingClientRect();
      width = bounds.width;
      height = bounds.height;
      const resolution = Math.min(devicePixelRatio, 1.5);
      canvas.width = Math.round(width * resolution);
      canvas.height = Math.round(height * resolution);
      context.setTransform(resolution, 0, 0, resolution, 0, 0);

      // Locate the ember in the source image after the CSS object-fit crop.
      const scale = Math.max(width / 1536, height / 1024);
      anchorX = (width - 1536 * scale) * 0.5 + 742 * scale;
      anchorY = (height - 1024 * scale) * 0.46 + 470 * scale;
      x = anchorX;
      y = anchorY;
    };

    const render = (now: number) => {
      frame = 0;
      const dt = Math.min((now - (previousTime || now - 16)) / 1000, 0.05);
      previousTime = now;
      const time = now / 1000;
      const bounds = hero.getBoundingClientRect();
      const scroll = clamp(-bounds.top / Math.min(bounds.height * 0.7, innerHeight * 0.55));
      const isDesktop = desktop.matches;
      const span = Math.min(width, height);
      const drift = span * (isDesktop ? 0.35 : 0.22);
      let offsetX = Math.cos(time * 0.9) * span * 0.075;
      let offsetY = Math.sin(time * 1.1) * span * 0.05;
      let strength = 0.18 + scroll * 0.62;

      if (isDesktop && pointer.active) {
        const rect = art.getBoundingClientRect();
        const dx = pointer.x - rect.left - anchorX;
        const dy = pointer.y - rect.top - anchorY;
        const distance = Math.hypot(dx, dy);
        const follow = 0.7 * Math.min(1, drift / Math.max(1, distance));
        offsetX = dx * follow;
        offsetY = dy * follow;
        strength = Math.max(strength, 0.55 + 0.45 * (1 - clamp(distance / (span * 0.56))));
      } else if (!isDesktop) {
        // Scroll opens the plume, then lets it dissolve as the artwork leaves.
        strength = 0.23 + Math.sin(scroll * Math.PI) * 0.75;
        offsetX += scroll * drift;
        offsetY -= Math.sin(scroll * Math.PI) * drift * 0.85;
      }

      const ease = 1 - Math.exp(-dt * 6);
      handProgress = blend(handProgress, scroll, ease);
      // The source artwork already has a close natural pose. Keep the scroll
      // travel restrained so the clipped silhouettes approach without crossing.
      const handTravel = Math.min(width, height) * 0.02 * handProgress;
      art.style.setProperty('--top-hand-x', `${handTravel}px`);
      art.style.setProperty('--top-hand-y', `${handTravel * 0.56}px`);
      art.style.setProperty('--bottom-hand-x', `${-handTravel}px`);
      art.style.setProperty('--bottom-hand-y', `${-handTravel * 0.56}px`);
      art.style.setProperty('--hand-progress', handProgress.toFixed(3));
      x = blend(x, anchorX + offsetX, ease);
      y = blend(y, anchorY + offsetY, ease);
      intensity = blend(intensity, strength, ease);
      canvas.style.opacity = intensity.toFixed(3);
      context.clearRect(0, 0, width, height);

      const radius = span * (0.12 + 0.11 * intensity);
      const light = context.createRadialGradient(anchorX, anchorY, 0, anchorX, anchorY, radius);
      light.addColorStop(0, 'rgba(255, 188, 107, 0.52)');
      light.addColorStop(0.28, 'rgba(246, 116, 45, 0.20)');
      light.addColorStop(1, 'rgba(199, 77, 28, 0)');
      context.fillStyle = light;
      context.fillRect(anchorX - radius, anchorY - radius, 2 * radius, 2 * radius);

      // Tapered translucent ribbons bend and overlap like ink suspended in water.
      const ribbons = isDesktop ? 8 : 5;
      const segments = 23;
      for (let ribbon = 0; ribbon < ribbons; ribbon++) {
        const phase = ribbon * 1.73;
        const length = span * (0.05 + 0.018 * (ribbon % 5) + intensity * 0.08);
        const angle = -0.65 + Math.sin(phase) * 1.65 + Math.sin(time * 0.85 + phase) * 0.38;
        const points = [];
        for (let step = 0; step <= segments; step++) {
          const t = step / segments;
          const curl = length * t * (
            Math.sin(t * 7.8 - time * 1.6 + phase) * 0.32
            + Math.sin(t * 16 + phase * 1.7 - time * 2.4) * 0.1
          );
          const ripple = 0.76 + 0.24 * Math.sin(t * 11 + phase - time * 1.4);
          const spread = Math.sin(t * Math.PI) * span * (0.005 + 0.018 * intensity) * ripple;
          const reach = t * length;
          points.push({
            x: blend(anchorX, x, t) + Math.cos(angle) * reach - Math.sin(angle) * curl,
            y: blend(anchorY, y, t) + Math.sin(angle) * reach + Math.cos(angle) * curl,
            dx: -Math.sin(angle) * spread,
            dy: Math.cos(angle) * spread,
          });
        }

        const end = points[segments];
        const ink = context.createLinearGradient(anchorX, anchorY, end.x, end.y);
        ink.addColorStop(0, 'rgba(255, 206, 139, 0.37)');
        ink.addColorStop(0.32, ribbon % 2 ? 'rgba(223, 121, 54, 0.45)' : 'rgba(255, 169, 98, 0.36)');
        ink.addColorStop(1, 'rgba(179, 62, 25, 0)');
        context.fillStyle = ink;
        context.beginPath();
        context.moveTo(anchorX, anchorY);
        for (const point of points) context.lineTo(point.x + point.dx, point.y + point.dy);
        for (let step = segments; step >= 0; step--) {
          const point = points[step];
          context.lineTo(point.x - point.dx, point.y - point.dy);
        }
        context.closePath();
        context.shadowColor = 'rgba(218, 107, 48, 0.34)';
        context.shadowBlur = 8;
        context.fill();
        context.shadowBlur = 0;
      }

      const motes = isDesktop ? 38 : 20;
      for (let index = 0; index < motes; index++) {
        const age = (time * (0.20 + (index % 5) * 0.025) + index * 0.618) % 1;
        const angle = index * 2.399 + age * 1.8;
        const distance = radius * age * (0.55 + (index % 7) * 0.13);
        const moteX = blend(anchorX, x, age) + Math.cos(angle) * distance;
        const moteY = blend(anchorY, y, age) + Math.sin(angle) * distance - age * 9;
        context.fillStyle = `rgba(255, 193, 117, ${Math.sin(age * Math.PI) * 0.72})`;
        context.beginPath();
        context.arc(moteX, moteY, 0.45 + (index % 4) * 0.24, 0, Math.PI * 2);
        context.fill();
      }

      frame = requestAnimationFrame(render);
    };

    const updatePlayback = () => {
      const playing = visible && !reduced.matches && !document.hidden && width > 0 && height > 0;
      if (playing && !frame) {
        previousTime = 0;
        frame = requestAnimationFrame(render);
      } else if (!playing) {
        cancelAnimationFrame(frame);
        frame = 0;
        canvas.style.opacity = '0';
      }
    };

    const onPointerMove = (event: PointerEvent) => {
      if (!desktop.matches || reduced.matches || !visible || event.pointerType === 'touch') return;
      const rect = art.getBoundingClientRect();
      pointer.x = event.clientX;
      pointer.y = event.clientY;
      pointer.active = event.clientX >= rect.left && event.clientX <= rect.right
        && event.clientY >= rect.top && event.clientY <= rect.bottom;
    };
    const onPointerLeave = () => { pointer.active = false; };

    resize();
    const sizeObserver = new ResizeObserver(() => {
      resize();
      updatePlayback();
    });
    sizeObserver.observe(art);
    const viewObserver = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (!visible) pointer.active = false;
      updatePlayback();
    });
    viewObserver.observe(art);
    hero.addEventListener('pointermove', onPointerMove, { passive: true });
    hero.addEventListener('pointerleave', onPointerLeave);
    reduced.addEventListener('change', updatePlayback);
    document.addEventListener('visibilitychange', updatePlayback);

    return () => {
      cancelAnimationFrame(frame);
      viewObserver.disconnect();
      sizeObserver.disconnect();
      hero.removeEventListener('pointermove', onPointerMove);
      hero.removeEventListener('pointerleave', onPointerLeave);
      reduced.removeEventListener('change', updatePlayback);
      document.removeEventListener('visibilitychange', updatePlayback);
    };
  }, []);

  return <canvas ref={canvasRef} className="hero-ink" aria-hidden="true" />;
}
