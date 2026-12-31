'use client';

import Image from 'next/image';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Atmosphere } from './Atmosphere';
import { Badge3D } from './Badge3D';
import { HeroInk } from './HeroInk';
import { LiquidIntro } from './LiquidIntro';

type CaseStudyKey = 'tripsync' | 'rideshare' | 'banking' | 'jwt';

type CaseStudy = {
  meta: string;
  title: string;
  summary: string;
  problem: string;
  decisions: string[];
  code: string;
  tradeoffs: string;
};

const CASE_STUDIES: Record<CaseStudyKey, CaseStudy> = {
  tripsync: {
    meta: 'CASE STUDY · SPRING BOOT 4.1.2',
    title: 'TripSync',
    summary:
      'Group trip expense tracking and member balance settlement backend engineered with MySQL, Flyway migrations, Hibernate validation, Redis, and JWT.',
    problem:
      'Splitting shared travel expenses across members requires exact decimal arithmetic, strict relational constraints, and reliable database migrations without runtime schema drift.',
    decisions: [
      'Configured Flyway versioned migrations and Hibernate ddl-auto=validate to catch missing tables or unmanaged entities (TripMember, invitations) at startup.',
      'Modeled JPA relationships with unique constraints and immutable Java record DTOs for predictable REST contracts.',
      'Implemented ExpenseService.getBalances() using Java Streams, BigDecimal math, and Collectors.groupingBy to eliminate floating-point rounding drift.',
      'Integrated JWT authentication and Redis caching for fast repeated balance reads.',
    ],
    code: `public Map<Long, BigDecimal> getBalances(Long tripId) {
  return expenseRepository.findByTripId(tripId).stream()
    .flatMap(exp -> exp.getSplits().stream())
    .collect(Collectors.groupingBy(
      ExpenseSplit::getMemberId,
      Collectors.reducing(BigDecimal.ZERO,
        ExpenseSplit::getNetDelta, BigDecimal::add)
    ));
}`,
    tradeoffs:
      'Prioritized strict schema validation and BigDecimal precision over quick prototyping; Flyway startup checks add a small boot step but prevent silent production data corruption.',
  },
  rideshare: {
    meta: 'CASE STUDY · EVENT-DRIVEN MICROSERVICES',
    title: 'Rideshare Microservices Backend',
    summary:
      'Decoupled rideservice and matchingservice architecture using Apache Kafka event streaming, weighted driver scoring, and the Transactional Outbox pattern.',
    problem:
      'Directly publishing Kafka events inside a database transaction risks dual-write inconsistency if the broker is temporarily unreachable or the DB commit rolls back.',
    decisions: [
      'Persisted ride lifecycle events to a transactional outbox table inside the same ACID database transaction as the ride state update.',
      'Scored candidate drivers inside matchingservice using a weighted formula across distance, rating, and availability.',
      'Configured Kafka consumer factories and DeadLetterPublishingRecoverer so poison-pill messages are safely isolated into Dead Letter Topics.',
    ],
    code: `DefaultErrorHandler errorHandler =
  new DefaultErrorHandler(
    new DeadLetterPublishingRecoverer(kafkaTemplate),
    new FixedBackOff(1000L, 3L)
  );
factory.setCommonErrorHandler(errorHandler);`,
    tradeoffs:
      'Outbox polling introduces minor eventual-consistency latency compared to synchronous RPC, in exchange for resilient decoupling and zero lost dispatch events.',
  },
  banking: {
    meta: 'CASE STUDY · TRANSACTIONAL PERSISTENCE',
    title: 'Banking Backend',
    summary:
      'Core banking REST API built with Java, Spring MVC, Hibernate/JPA, and MySQL focusing on atomic transfers and clean layered architecture.',
    problem:
      'Account transfer operations must guarantee that debit and credit mutations succeed or fail together with zero partial updates.',
    decisions: [
      'Wrapped transfer workflows in clear @Transactional service boundaries with input validation.',
      'Normalized MySQL account and ledger tables to preserve referential integrity.',
      'Separated controllers, services, repositories, and centralized exception handling for maintainability.',
    ],
    code: `@Transactional
public TransferReceipt transfer(TransferRequest req) {
  Account from = accountRepo.findById(req.fromId()).orElseThrow();
  Account to = accountRepo.findById(req.toId()).orElseThrow();
  from.debit(req.amount());
  to.credit(req.amount());
  return TransferReceipt.completed(from.getId(), to.getId(), req.amount());
}`,
    tradeoffs:
      'Kept the service intentionally monolithic and ACID-first to prioritize auditability and straightforward debugging over premature microservice splitting.',
  },
  jwt: {
    meta: 'CASE STUDY · SECURITY & RBAC',
    title: 'JWT Auth & Authorization Service',
    summary:
      'Stateless authentication and role-based access control microservice using HS256 JWT signing and Spring Security filter chains.',
    problem:
      'Distributed REST APIs need verifiable, stateless identity claims without hitting a central session store on every request.',
    decisions: [
      'Signed compact access tokens using HS256 with strict expiration and subject/role claims.',
      'Enforced route-level RBAC inside a clean SecurityFilterChain with deterministic 401/403 JSON responses.',
      'Isolated token parsing and validation into a dedicated filter component.',
    ],
    code: `String token = Jwts.builder()
  .subject(user.getUsername())
  .claim("role", user.getRole())
  .issuedAt(now)
  .expiration(expiry)
  .signWith(signingKey, Jwts.SIG.HS256)
  .compact();`,
    tradeoffs:
      'Stateless JWTs reduce database load per request, while requiring short expiration windows to bound token revocation latency.',
  },
};

function DragHeading({
  as: Tag = 'h2',
  className = '',
  text,
}: {
  as?: 'h1' | 'h2';
  className?: string;
  text: string;
}) {
  const [prefersReduced, setPrefersReduced] = useState(false);

  useEffect(() => {
    setPrefersReduced(window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }, []);

  const handleEnter = (e: React.PointerEvent<HTMLSpanElement>) => {
    if (prefersReduced) return;
    const rx = (Math.random() - 0.5) * 14;
    const ry = -6 - Math.random() * 10;
    const rot = (Math.random() - 0.5) * 12;
    e.currentTarget.style.transform = `translate3d(${rx}px, ${ry}px, 0) rotate(${rot}deg)`;
  };

  const handleLeave = (e: React.PointerEvent<HTMLSpanElement>) => {
    e.currentTarget.style.transform = 'translate3d(0,0,0) rotate(0deg)';
  };

  return (
    <Tag className={`drag-heading ${className}`.trim()} aria-label={text}>
      {text.split(' ').map((word, index) => (
        <span key={`${word}-${index}`} aria-hidden="true">
          {index > 0 && ' '}
          <span className="drag-word">
            {Array.from(word, (letter, letterIndex) => (
              <span
                key={letterIndex}
                className="drag-char"
                onPointerEnter={handleEnter}
                onPointerLeave={handleLeave}
              >
                {letter}
              </span>
            ))}
          </span>
        </span>
      ))}
    </Tag>
  );
}

export function Portfolio() {
  const [introOpen, setIntroOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [activeNav, setActiveNav] = useState('home');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [activeCase, setActiveCase] = useState<CaseStudyKey | null>(null);
  const [toastMsg, setToastMsg] = useState('');
  const [toastVisible, setToastVisible] = useState(false);
  const [copyLabel, setCopyLabel] = useState('Copy Email');

  const progressRef = useRef<HTMLDivElement>(null);
  const lastFocusedBtnRef = useRef<HTMLButtonElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const copyTimerRef = useRef<number | null>(null);
  const drawerCloseRef = useRef<HTMLButtonElement>(null);
  const drawerRef = useRef<HTMLElement>(null);
  const introReplayRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const introKey = 'aman-kr-intro-seen';
    if (window.sessionStorage.getItem(introKey) === '1') return;

    window.sessionStorage.setItem(introKey, '1');
    setIntroOpen(true);
  }, []);

  const closeIntro = useCallback(() => {
    setIntroOpen(false);
    introReplayRef.current?.focus({ preventScroll: true });
  }, []);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setToastVisible(true);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastVisible(false), 2800);
  }, []);

  const closeDrawer = useCallback(() => {
    setActiveCase(null);
    document.body.style.overflow = '';
    if (lastFocusedBtnRef.current) {
      lastFocusedBtnRef.current.focus();
      lastFocusedBtnRef.current = null;
    }
  }, []);

  const openDrawer = (key: CaseStudyKey, btn: HTMLButtonElement) => {
    lastFocusedBtnRef.current = btn;
    setActiveCase(key);
    document.body.style.overflow = 'hidden';
    window.requestAnimationFrame(() => drawerCloseRef.current?.focus());
  };

  useEffect(() => {
    const sections = Array.from(document.querySelectorAll<HTMLElement>('main section[id]'));
    let sectionOffsets = sections.map((s) => ({ id: s.id, top: s.offsetTop }));
    let scrollRaf = 0;

    const updateOffsets = () => {
      sectionOffsets = sections.map((s) => ({ id: s.id, top: s.offsetTop }));
    };

    const runScroll = () => {
      scrollRaf = 0;
      const st = window.scrollY;
      const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const ratio = st / max;
      if (progressRef.current) {
        progressRef.current.style.width = `${Math.min(100, ratio * 100)}%`;
      }
      setScrolled(st > 40);

      let currentId = 'home';
      for (const sec of sectionOffsets) {
        if (st >= sec.top - 220) currentId = sec.id;
      }
      setActiveNav(currentId);
    };

    const onScroll = () => {
      if (!scrollRaf) {
        scrollRaf = window.requestAnimationFrame(runScroll);
      }
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', updateOffsets);
    runScroll();

    const revealObs = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) entry.target.classList.add('visible');
        });
      },
      { threshold: 0.12 }
    );
    document.querySelectorAll('.reveal').forEach((el) => revealObs.observe(el));

    return () => {
      if (scrollRaf) window.cancelAnimationFrame(scrollRaf);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', updateOffsets);
      revealObs.disconnect();
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (activeCase) closeDrawer();
        else if (mobileOpen) setMobileOpen(false);
        else if (introOpen) closeIntro();
        return;
      }
      if (e.key === 'Tab' && activeCase && drawerRef.current) {
        const focusable = Array.from(
          drawerRef.current.querySelectorAll<HTMLElement>(
            'button, a[href], [tabindex]:not([tabindex="-1"])'
          )
        ).filter((el) => !el.hasAttribute('disabled'));
        if (!focusable.length) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeCase, mobileOpen, introOpen, closeDrawer, closeIntro]);

  const handleCopyEmail = async () => {
    const email = 'amank.dev@example.com';
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(email);
      } else {
        const ta = document.createElement('textarea');
        ta.value = email;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      setCopyLabel('Copied Email ✓');
      showToast('Address copied to clipboard');
    } catch {
      setCopyLabel('Copy Failed');
      showToast('Clipboard unavailable — open live profile to connect');
    }
    if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
    copyTimerRef.current = window.setTimeout(() => setCopyLabel('Copy Email'), 2400);
  };

  const caseData = activeCase ? CASE_STUDIES[activeCase] : null;

  return (
    <>
      <div id="scroll-progress" ref={progressRef} aria-hidden="true" />
      <Atmosphere />

      {introOpen && <LiquidIntro onReveal={closeIntro} />}

      <a className="skip-link" href="#main-content">
        Skip to main content
      </a>

      <header className={`site-nav${scrolled ? ' scrolled' : ''}`} id="siteNav">
        <a href="#home" className="nav-brand">
          <span className="nav-dot" />
          AMAN KR
        </a>
        <nav className="nav-links" aria-label="Primary Navigation">
          {[
            ['home', 'Home'],
            ['about', 'About'],
            ['projects', 'Projects'],
            ['skills', 'Skills'],
            ['contact', 'Contact'],
          ].map(([id, label]) => (
            <a key={id} href={`#${id}`} className={activeNav === id ? 'active' : ''}>
              {label}
            </a>
          ))}
        </nav>
        <div className="nav-actions">
          <button
            type="button"
            className="mobile-menu-btn"
            id="mobileMenuBtn"
            aria-label="Open menu"
            onClick={() => setMobileOpen(true)}
          >
            ☰
          </button>
        </div>
      </header>

      <div
        className={`mobile-drawer${mobileOpen ? ' open' : ''}`}
        id="mobileDrawer"
        role="dialog"
        aria-modal="true"
        aria-label="Mobile Navigation"
        aria-hidden={!mobileOpen}
      >
        <button
          type="button"
          className="btn-pill"
          id="mobileDrawerClose"
          onClick={() => setMobileOpen(false)}
        >
          Close ×
        </button>
        {[
          ['home', 'Home'],
          ['about', 'About'],
          ['projects', 'Projects'],
          ['skills', 'Skills'],
          ['contact', 'Contact'],
        ].map(([id, label]) => (
          <a key={id} href={`#${id}`} onClick={() => setMobileOpen(false)}>
            {label}
          </a>
        ))}
      </div>

      <main id="main-content" tabIndex={-1}>
        <section id="home" aria-labelledby="hero-title">
          <div className="hero-grid">
            <div className="hero-copy">
              <div className="hero-badge">
                <span className="hero-badge-dot" aria-hidden="true" />
                <span>Open to SDE / Backend Internships</span>
              </div>
              <h1 id="hero-title" className="hero-title">AMAN KR</h1>
              <p className="hero-role">Software Engineer</p>
              <p className="hero-lead">
                I build systems that don&apos;t just work—they make sense. Java Backend Development
                with Spring Boot, Apache Kafka, Redis, and MySQL.
              </p>
              <div className="hero-ctas">
                <a href="#projects" className="btn-pill btn-primary">
                  Explore My Work <span aria-hidden="true">↘</span>
                </a>
                <a href="#contact" className="btn-pill">
                  Contact Me
                </a>
              </div>
              <div className="hero-meta-row">
                <span>Dehradun, India</span>
                <a
                  href="https://the-unfinished-self-lyart.vercel.app/"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Live Profile ↗
                </a>
              </div>
            </div>

            <div className="hero-art">
              <Image
                className="hero-art-image hero-art-base"
                src="/images/hero-hands.webp"
                width={1536}
                height={1024}
                alt="Two sculpted hands reach toward a small amber ember between their fingertips."
                priority
                unoptimized
              />
              <Image className="hero-art-image hero-hand hero-hand-top" src="/images/hero-hands.webp" width={1536} height={1024} alt="" aria-hidden="true" unoptimized />
              <Image className="hero-art-image hero-hand hero-hand-bottom" src="/images/hero-hands.webp" width={1536} height={1024} alt="" aria-hidden="true" unoptimized />
              <HeroInk />
            </div>
          </div>
        </section>

        <section id="about">
          <div className="container">
            <span className="section-eyebrow">01 / About</span>
            <DragHeading
              as="h2"
              className="section-title reveal"
              text="I build software with an engineering mindset."
            />
            <div className="about-grid">
              <div className="about-copy reveal">
                <p>
                  I am a Computer Science &amp; Engineering undergraduate at DIT University
                  (2024–2028) focused on Java backend development, database architecture, and
                  distributed systems.
                </p>
                <p>
                  Rather than treating frameworks as black boxes, I work from first
                  principles—understanding Kafka error-handling pipelines, Transactional Outbox
                  consistency, Flyway schema migrations, and JWT signing invariants.
                </p>
                <p>
                  Whether designing TripSync&apos;s BigDecimal balance settlement engine or
                  coordinating microservices for Rideshare dispatch, I optimize for maintainability,
                  correctness, and clean API contracts.
                </p>
              </div>
              <div className="stats-grid reveal">
                <div className="stat-card">
                  <div className="stat-value">8.89</div>
                  <div className="stat-label">CGPA / 10.0</div>
                </div>
                <div className="stat-card">
                  <div className="stat-value">4+</div>
                  <div className="stat-label">Backend Systems</div>
                </div>
                <div className="stat-card">
                  <div className="stat-value">Java</div>
                  <div className="stat-label">Primary Stack</div>
                </div>
                <div className="stat-card">
                  <div className="stat-value">2028</div>
                  <div className="stat-label">B.Tech Graduation</div>
                </div>
              </div>
              <div className="about-badge">
                <Badge3D />
              </div>
            </div>
          </div>
        </section>

        <section id="projects">
          <div className="container">
            <span className="section-eyebrow">02 / Selected Projects</span>
            <DragHeading
              as="h2"
              className="section-title reveal"
              text="Backend systems engineered for real constraints."
            />

            <div className="projects-list">
              <article className="project-card reveal">
                <div>
                  <div className="project-meta">
                    <span>01 · Spring Boot 4.1.2 Backend</span>
                    <span className="status-pill">Active</span>
                  </div>
                  <h3 className="project-title">TripSync</h3>
                  <p className="project-desc">
                    Group trip expense tracking and member balance settlement backend featuring
                    strict JPA entity modeling, Flyway versioned migrations, JWT auth, and Redis
                    caching.
                  </p>
                  <div className="project-challenge">
                    Technical challenge: Eliminating floating-point drift and startup schema
                    mismatches via <code>BigDecimal</code> stream reductions,{' '}
                    <code>Collectors.groupingBy</code>, and Flyway constraints.
                  </div>
                  <div className="stack-row">
                    <span className="stack-chip">Java</span>
                    <span className="stack-chip">Spring Boot 4.1.2</span>
                    <span className="stack-chip">MySQL</span>
                    <span className="stack-chip">Flyway</span>
                    <span className="stack-chip">Redis</span>
                    <span className="stack-chip">JWT</span>
                  </div>
                  <button
                    type="button"
                    className="btn-pill btn-primary"
                    onClick={(e) => openDrawer('tripsync', e.currentTarget)}
                  >
                    Read Case Study →
                  </button>
                </div>
                <div className="project-visual">
                  <div className="arch-line">Client REST API (DTO Records + JWT)</div>
                  <div className="arch-arrow">↓</div>
                  <div className="arch-line">ExpenseService.getBalances() · BigDecimal</div>
                  <div className="arch-arrow">↓</div>
                  <div className="arch-line">Redis Cache ↔ MySQL + Flyway Migrations</div>
                </div>
              </article>

              <article className="project-card reveal">
                <div>
                  <div className="project-meta">
                    <span>02 · Event-Driven Microservices</span>
                    <span className="status-pill">Completed</span>
                  </div>
                  <h3 className="project-title">Rideshare Microservices Backend</h3>
                  <p className="project-desc">
                    Decoupled <code>rideservice</code> and <code>matchingservice</code> architecture
                    implementing weighted driver scoring, Apache Kafka streaming, and the
                    Transactional Outbox pattern.
                  </p>
                  <div className="project-challenge">
                    Technical challenge: Guaranteeing reliable event delivery and poison-pill
                    isolation using <code>DeadLetterPublishingRecoverer</code> and outbox polling.
                  </div>
                  <div className="stack-row">
                    <span className="stack-chip">Java</span>
                    <span className="stack-chip">Spring Boot</span>
                    <span className="stack-chip">Apache Kafka</span>
                    <span className="stack-chip">Transactional Outbox</span>
                    <span className="stack-chip">MySQL</span>
                  </div>
                  <button
                    type="button"
                    className="btn-pill btn-primary"
                    onClick={(e) => openDrawer('rideshare', e.currentTarget)}
                  >
                    Read Case Study →
                  </button>
                </div>
                <div className="project-visual">
                  <div className="arch-line">rideservice → Outbox Table (Atomic TX)</div>
                  <div className="arch-arrow">↓</div>
                  <div className="arch-line">Kafka Topic → matchingservice (Weighted Score)</div>
                  <div className="arch-arrow">↓</div>
                  <div className="arch-line">DeadLetterPublishingRecoverer → DLT</div>
                </div>
              </article>

              <article className="project-card reveal">
                <div>
                  <div className="project-meta">
                    <span>03 · Transactional Persistence</span>
                    <span className="status-pill">Completed</span>
                  </div>
                  <h3 className="project-title">Banking Backend</h3>
                  <p className="project-desc">
                    Core banking REST service emphasizing atomic account transfers, normalized MySQL
                    schema integrity, validation, exception handling, and maintainable layered
                    architecture.
                  </p>
                  <div className="project-challenge">
                    Technical challenge: Preventing inconsistent ledger states during concurrent
                    balance debits and credits using transactional boundaries.
                  </div>
                  <div className="stack-row">
                    <span className="stack-chip">Java</span>
                    <span className="stack-chip">Spring MVC</span>
                    <span className="stack-chip">Hibernate / JPA</span>
                    <span className="stack-chip">MySQL</span>
                  </div>
                  <button
                    type="button"
                    className="btn-pill btn-primary"
                    onClick={(e) => openDrawer('banking', e.currentTarget)}
                  >
                    Read Case Study →
                  </button>
                </div>
                <div className="project-visual">
                  <div className="arch-line">AccountController · Validation Layer</div>
                  <div className="arch-arrow">↓</div>
                  <div className="arch-line">@Transactional Transfer Service</div>
                  <div className="arch-arrow">↓</div>
                  <div className="arch-line">Normalized MySQL Ledger (ACID)</div>
                </div>
              </article>

              <article className="project-card reveal">
                <div>
                  <div className="project-meta">
                    <span>04 · Security &amp; Access Control</span>
                    <span className="status-pill">Completed</span>
                  </div>
                  <h3 className="project-title">JWT Auth &amp; Authorization Service</h3>
                  <p className="project-desc">
                    Stateless authentication and role-based access control microservice built with{' '}
                    <code>HS256</code> JWT signing, refresh workflows, and strict security filter
                    chaining.
                  </p>
                  <div className="project-challenge">
                    Technical challenge: Designing clean stateless filter verification with
                    predictable token expiration and authorization failure responses.
                  </div>
                  <div className="stack-row">
                    <span className="stack-chip">Java</span>
                    <span className="stack-chip">Spring Security</span>
                    <span className="stack-chip">JWT (HS256)</span>
                    <span className="stack-chip">REST APIs</span>
                  </div>
                  <button
                    type="button"
                    className="btn-pill btn-primary"
                    onClick={(e) => openDrawer('jwt', e.currentTarget)}
                  >
                    Read Case Study →
                  </button>
                </div>
                <div className="project-visual">
                  <div className="arch-line">Auth Request → Credential Verification</div>
                  <div className="arch-arrow">↓</div>
                  <div className="arch-line">HS256 Signed JWT Issuing &amp; Claims</div>
                  <div className="arch-arrow">↓</div>
                  <div className="arch-line">SecurityFilterChain · RBAC Guard</div>
                </div>
              </article>
            </div>
          </div>
        </section>

        <section id="skills">
          <div className="container">
            <span className="section-eyebrow">03 / Technical Skills</span>
            <DragHeading
              as="h2"
              className="section-title reveal"
              text="Tools I engineer with daily—and what I am exploring."
            />
            <div className="skills-grid">
              <div className="skill-group reveal">
                <h3>Backend Development</h3>
                <span className="skill-sub">Core Experience</span>
                <div className="skill-chips">
                  <span className="skill-chip">Java</span>
                  <span className="skill-chip">Spring Boot</span>
                  <span className="skill-chip">Spring MVC</span>
                  <span className="skill-chip">Hibernate / JPA</span>
                  <span className="skill-chip">REST APIs</span>
                  <span className="skill-chip">JWT (HS256)</span>
                  <span className="skill-chip">MySQL</span>
                  <span className="skill-chip">Flyway</span>
                </div>
              </div>
              <div className="skill-group reveal">
                <h3>Systems &amp; Messaging</h3>
                <span className="skill-sub">Applied + Exploring</span>
                <div className="skill-chips">
                  <span className="skill-chip">Apache Kafka</span>
                  <span className="skill-chip">Transactional Outbox</span>
                  <span className="skill-chip">Redis</span>
                  <span className="skill-chip">Dead Letter Topics</span>
                  <span className="skill-chip learning">Docker</span>
                  <span className="skill-chip learning">Kubernetes</span>
                </div>
              </div>
              <div className="skill-group reveal">
                <h3>CS Fundamentals</h3>
                <span className="skill-sub">Academic &amp; Applied</span>
                <div className="skill-chips">
                  <span className="skill-chip">OOP &amp; Collections</span>
                  <span className="skill-chip">Multithreading</span>
                  <span className="skill-chip">DBMS &amp; Normalization</span>
                  <span className="skill-chip">Computer Networks</span>
                  <span className="skill-chip">Algorithms &amp; Data Structures</span>
                </div>
              </div>
              <div className="skill-group reveal">
                <h3>Engineering Tools</h3>
                <span className="skill-sub">Workflow</span>
                <div className="skill-chips">
                  <span className="skill-chip">Maven</span>
                  <span className="skill-chip">Git &amp; GitHub</span>
                  <span className="skill-chip">IntelliJ IDEA</span>
                  <span className="skill-chip">Postman</span>
                  <span className="skill-chip">Linux</span>
                  <span className="skill-chip learning">OpenTelemetry</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section id="philosophy">
          <div className="container">
            <span className="section-eyebrow">04 / Engineering Philosophy</span>
            <DragHeading
              as="h2"
              className="section-title reveal"
              text="Good software is engineered, not improvised."
            />
            <div className="philosophy-list reveal">
              <div className="phil-row">
                <span className="phil-num">01</span>
                <div className="phil-title">Understand the Problem</div>
                <p className="phil-desc">
                  Clarify data invariants, failure modes, and domain boundaries before writing the
                  first controller or entity.
                </p>
              </div>
              <div className="phil-row">
                <span className="phil-num">02</span>
                <div className="phil-title">Design the Architecture</div>
                <p className="phil-desc">
                  Model normalized schemas, versioned Flyway migrations, and clean DTO contracts
                  that keep coupling low.
                </p>
              </div>
              <div className="phil-row">
                <span className="phil-num">03</span>
                <div className="phil-title">Build Incrementally</div>
                <p className="phil-desc">
                  Deliver focused vertical slices—from entity and repository through transactional
                  service and REST endpoint.
                </p>
              </div>
              <div className="phil-row">
                <span className="phil-num">04</span>
                <div className="phil-title">Validate and Test</div>
                <p className="phil-desc">
                  Verify edge cases like floating-point precision, schema startup validation, and
                  dead-letter recovery paths.
                </p>
              </div>
              <div className="phil-row">
                <span className="phil-num">05</span>
                <div className="phil-title">Measure and Improve</div>
                <p className="phil-desc">
                  Audit queries, caching opportunities, and error pipelines iteratively until the
                  system feels predictable.
                </p>
              </div>
            </div>
          </div>
        </section>

        <section id="journey">
          <div className="container">
            <span className="section-eyebrow">05 / Journey</span>
            <DragHeading
              as="h2"
              className="section-title reveal"
              text="Academic & engineering milestones."
            />
            <div className="timeline reveal">
              <div className="timeline-item">
                <div className="timeline-date">2026 · Active Build</div>
                <h3>TripSync — Spring Boot 4.1.2 Backend</h3>
                <p>
                  Built group expense tracking and balance settlement using MySQL, Flyway
                  migrations, Hibernate validation, Redis, JWT, and <code>BigDecimal</code> stream
                  reductions.
                </p>
              </div>
              <div className="timeline-item">
                <div className="timeline-date">2026 · Microservices Milestone</div>
                <h3>Rideshare Microservices Backend</h3>
                <p>
                  Implemented <code>rideservice</code> and <code>matchingservice</code> with
                  weighted driver scoring, Apache Kafka event streaming, Transactional Outbox, and
                  DLT recovery.
                </p>
              </div>
              <div className="timeline-item">
                <div className="timeline-date">2025 · Hackathon</div>
                <h3>Smart India Hackathon — 25028 Smart Classroom &amp; Timetable Scheduler</h3>
                <p>
                  Co-designed a constraint-based scheduling platform featuring workload heatmaps,
                  Google Calendar sync, and an LLM assistant.
                </p>
              </div>
              <div className="timeline-item">
                <div className="timeline-date">2024 – 2028</div>
                <h3>B.Tech in Computer Science &amp; Engineering — DIT University</h3>
                <p>
                  Maintaining a <strong>8.89 / 10.0 CGPA</strong> with deep focus on Java, DBMS,
                  Computer Networks, Operating Systems, and Algorithms.
                </p>
              </div>
            </div>
          </div>
        </section>

        <section id="exploring">
          <div className="container">
            <span className="section-eyebrow">06 / Currently Exploring</span>
            <h2 className="visually-hidden">Currently Exploring</h2>
            <div className="exploring-grid reveal">
              <div className="explore-card">
                <h3>Distributed Systems</h3>
                <p>Idempotency keys, eventual consistency, and reliable outbox workers.</p>
              </div>
              <div className="explore-card">
                <h3>Observability</h3>
                <p>Structured logging, OpenTelemetry tracing, and Prometheus/Grafana metrics.</p>
              </div>
              <div className="explore-card">
                <h3>Container Infrastructure</h3>
                <p>Dockerized Spring Boot services and deployment workflows on Linux.</p>
              </div>
            </div>
          </div>
        </section>

        <section id="contact">
          <div className="container reveal">
            <span className="section-eyebrow">07 / Contact</span>
            <DragHeading
              as="h2"
              className="contact-title"
              text="Let's build something meaningful."
            />
            <p style={{ maxWidth: 560, margin: '0 auto', color: 'var(--ink-sage)' }}>
              Available for Java Backend &amp; Software Engineering internship opportunities. Reach
              out directly or explore my live profile.
            </p>
            <div className="contact-links">
              <button
                type="button"
                className="btn-pill btn-primary"
                id="copyEmailBtn"
                onClick={handleCopyEmail}
              >
                {copyLabel}
              </button>
              <a
                href="https://the-unfinished-self-lyart.vercel.app/"
                target="_blank"
                rel="noopener noreferrer"
                className="btn-pill"
              >
                Personal Site ↗
              </a>
            </div>
          </div>
        </section>
      </main>

      <footer>
        <span>© 2026 AMAN KR · DEHRADUN, INDIA</span>
        <div style={{ display: 'flex', gap: '1.5rem', alignItems: 'center' }}>
          <button
            type="button"
            id="footerReplayBtn"
            ref={introReplayRef}
            onClick={() => setIntroOpen(true)}
          >
            Replay Intro
          </button>
          <a href="#home">Back to Top ↑</a>
        </div>
      </footer>

      <div
        className={`status-toast${toastVisible ? ' show' : ''}`}
        id="statusToast"
        role="status"
        aria-live="polite"
      >
        {toastMsg}
      </div>

      <div
        className={`drawer-backdrop${activeCase ? ' open' : ''}`}
        id="drawerBackdrop"
        onClick={closeDrawer}
      />

      <aside
        className={`case-drawer${activeCase ? ' open' : ''}`}
        id="caseDrawer"
        ref={drawerRef}
        aria-hidden={!activeCase}
        aria-modal="true"
        role="dialog"
        aria-label="Project Case Study"
      >
        <div className="drawer-header">
          <span
            id="drawerMeta"
            style={{
              fontFamily: 'var(--font-mono)',
              fontSize: '0.72rem',
              color: 'var(--accent-sage)',
              letterSpacing: '0.14em',
              textTransform: 'uppercase',
            }}
          >
            {caseData?.meta ?? 'CASE STUDY'}
          </span>
          <button
            type="button"
            className="drawer-close"
            id="drawerClose"
            ref={drawerCloseRef}
            onClick={closeDrawer}
          >
            Close ×
          </button>
        </div>
        <h2
          id="drawerTitle"
          style={{ fontFamily: 'var(--font-display)', fontSize: '2rem', marginBottom: '0.75rem' }}
        >
          {caseData?.title}
        </h2>
        <p id="drawerSummary" style={{ color: 'var(--ink-sage)', marginBottom: '1.75rem' }}>
          {caseData?.summary}
        </p>
        <div className="drawer-section">
          <h3>Problem &amp; Motivation</h3>
          <p id="drawerProblem">{caseData?.problem}</p>
        </div>
        <div className="drawer-section">
          <h3>Architecture &amp; Decisions</h3>
          <ul id="drawerDecisions">
            {caseData?.decisions.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
        <div className="drawer-section">
          <h3>Implementation Snippet</h3>
          <pre className="code-block" id="drawerCode">
            {caseData?.code}
          </pre>
        </div>
        <div className="drawer-section">
          <h3>Trade-offs &amp; Verification</h3>
          <p id="drawerTradeoffs">{caseData?.tradeoffs}</p>
        </div>
      </aside>
    </>
  );
}
