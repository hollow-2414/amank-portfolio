'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

export function Badge3D() {
  const cardRef = useRef<HTMLDivElement>(null);
  const strapRef = useRef<SVGPathElement>(null);
  const [flipped, setFlipped] = useState(false);

  const physicsRef = useRef({
    dragging: false,
    captured: false,
    pointerId: -1,
    startX: 0,
    startY: 0,
    tx: 0,
    ty: 0,
    vx: 0,
    vy: 0,
    moved: 0,
    rafId: 0,
    prefersReduced: false,
  });

  const stepPhysics = useCallback(() => {
    const p = physicsRef.current;
    if (!p.dragging) {
      p.vx += -p.tx * 0.085;
      p.vy += -p.ty * 0.085;
      p.vx *= 0.82;
      p.vy *= 0.82;
      p.tx += p.vx;
      p.ty += p.vy;
    }

    const settled =
      !p.dragging &&
      Math.abs(p.tx) < 0.01 &&
      Math.abs(p.ty) < 0.01 &&
      Math.abs(p.vx) < 0.01 &&
      Math.abs(p.vy) < 0.01;

    if (settled) {
      p.tx = 0;
      p.ty = 0;
      p.vx = 0;
      p.vy = 0;
    }

    const rotY = Math.max(-18, Math.min(18, p.tx * 0.14));
    const rotX = Math.max(-18, Math.min(18, -p.ty * 0.14));

    if (cardRef.current) {
      cardRef.current.style.transform = `translate3d(${p.tx}px, ${p.ty}px, 0) rotateX(${rotX}deg) rotateY(${rotY}deg)`;
    }
    if (strapRef.current) {
      const cx = 160 + p.tx * 0.45;
      const cy = 110 + p.ty * 0.35;
      strapRef.current.setAttribute(
        'd',
        `M160 0 Q${cx} ${cy} ${160 + p.tx * 0.9} ${185 + p.ty * 0.85}`
      );
    }

    if (!settled) {
      p.rafId = window.requestAnimationFrame(stepPhysics);
    } else {
      p.rafId = 0;
    }
  }, []);

  const ensureLoop = useCallback(() => {
    const p = physicsRef.current;
    if (!p.prefersReduced && !p.rafId) {
      p.rafId = window.requestAnimationFrame(stepPhysics);
    }
  }, [stepPhysics]);

  useEffect(() => {
    const p = physicsRef.current;
    p.prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    return () => {
      if (p.rafId) window.cancelAnimationFrame(p.rafId);
    };
  }, []);

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const p = physicsRef.current;
    p.dragging = true;
    p.captured = false;
    p.pointerId = e.pointerId;
    p.moved = 0;
    p.startX = e.clientX - p.tx;
    p.startY = e.clientY - p.ty;
    ensureLoop();
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const p = physicsRef.current;
    if (!p.dragging) return;
    const nx = e.clientX - p.startX;
    const ny = e.clientY - p.startY;
    const delta = Math.hypot(nx - p.tx, ny - p.ty);
    p.moved += delta;

    if (!p.captured && p.moved > 4) {
      p.captured = true;
      try {
        e.currentTarget.setPointerCapture(p.pointerId);
      } catch {
        // Ignore if pointer is no longer active
      }
    }

    p.vx = (nx - p.tx) * 0.65;
    p.vy = (ny - p.ty) * 0.65;
    p.tx = Math.max(-150, Math.min(150, nx));
    p.ty = Math.max(-90, Math.min(120, ny));
  };

  const onPointerUp = () => {
    const p = physicsRef.current;
    p.dragging = false;
    p.captured = false;
    if (p.moved < 8) {
      setFlipped((prev) => !prev);
    }
    ensureLoop();
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      setFlipped((prev) => !prev);
    }
  };

  return (
    <div className="lanyard-stage" id="lanyardStage">
      <svg
        className="lanyard-strap-svg"
        viewBox="0 0 320 580"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path
          id="lanyardStrap"
          ref={strapRef}
          d="M160 0 Q160 110 160 185"
          fill="none"
          stroke="rgba(244,245,238,0.28)"
          strokeWidth="4"
          strokeLinecap="round"
        />
      </svg>
      <div>
        <div
          className={`lanyard-card-wrap${flipped ? ' flipped' : ''}`}
          id="lanyardCard"
          ref={cardRef}
          role="button"
          tabIndex={0}
          aria-label="Interactive developer identity card. Drag to throw or press Enter/Space to flip."
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onKeyDown={onKeyDown}
        >
          <div className="lanyard-card-inner">
            <div className="lanyard-face front">
              <img
                className="lanyard-portrait"
                src="/images/profile-photo.png"
                alt=""
                aria-hidden="true"
              />
              <div>
                <div className="lanyard-slot" />
                <div className="lanyard-top-meta">
                  <span>ACCESS · 2026</span>
                  <span>JAVA / SPRING</span>
                </div>
                <div className="lanyard-monogram">AK</div>
                <div className="lanyard-name">Aman Kr</div>
                <div className="lanyard-role">Software Engineer · Backend</div>
                <div className="lanyard-tags">
                  <span>Spring Boot</span>
                  <span>Kafka</span>
                  <span>Redis</span>
                  <span>MySQL</span>
                </div>
              </div>
              <div className="lanyard-top-meta">
                <span>DIT UNIV.</span>
                <span>CGPA 8.89</span>
              </div>
            </div>
            <div className="lanyard-face back">
              <div>
                <div className="lanyard-slot" />
                <div className="lanyard-top-meta">
                  <span>ID · DEV-889</span>
                  <span>VERIFIED</span>
                </div>
                <p style={{ fontSize: '0.86rem', color: 'var(--ink-sage)', marginTop: '1.4rem' }}>
                  First-principles backend engineering focused on transactional integrity,
                  dead-letter recovery, and clean domain modeling.
                </p>
              </div>
              <div>
                <div className="barcode" />
                <div className="lanyard-top-meta" style={{ marginTop: '0.65rem' }}>
                  <span>DEHRADUN, IN</span>
                  <span>VERCEL / AMAN KR</span>
                </div>
              </div>
            </div>
          </div>
        </div>
        <div className="lanyard-hint">Drag to throw · Click or Enter to flip</div>
      </div>
    </div>
  );
}
