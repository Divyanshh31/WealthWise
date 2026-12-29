import { BrandWordmark } from '../components/BrandWordmark';
import { type MouseEvent, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ProductTour } from '../components/ProductTour';
import { BrandMark, StaggerText } from '../components/motion';
import { ThemeToggle } from '../components/ThemeToggle';
import { runViewTransition } from '../components/viewTransition';
import { createSampleWorkspace } from '../api/demo';
import { ErrorText } from '../components/ui';
import { useHoverDropdown } from '../components/useHoverDropdown';
import './landing-stage.css';

const pillars = [
  {
    index: '01',
    title: 'Ledger & budgets',
    desc: 'Track income, expenses, CSV or PDF imports, loans, and category limits in one clear ledger.',
  },
  {
    index: '02',
    title: 'What-if simulator',
    desc: 'Model changes in income, spending, or debt repayment before touching your real numbers.',
  },
  {
    index: '03',
    title: 'AI document assistant',
    desc: 'Ask questions across uploaded agreements and ledger totals with exact cited excerpts.',
  },
  {
    index: '04',
    title: 'Family & reports',
    desc: 'Share selected records in a family workspace, track goals, and export clean PDF summaries.',
  },
];

const scenes = [
  {
    title: 'Monthly spending',
    amount: '₹34,515',
    detail: 'Housing and groceries lead this month’s recorded spend.',
    bars: [32, 46, 38, 64, 56, 82],
  },
  {
    title: 'Emergency fund',
    amount: '₹72,000',
    detail: 'Saved toward a ₹1,00,000 personal milestone.',
    bars: [14, 24, 39, 49, 63, 72],
  },
  {
    title: 'Loan balance',
    amount: '₹2,40,000',
    detail: 'Projected principal drops steadily with each repayment.',
    bars: [92, 83, 77, 65, 57, 50],
  },
];

const preview = import.meta.env.MODE === 'showcase';

export function LandingPage({
  authenticated,
  onLogin,
  start,
}: {
  authenticated: boolean;
  onLogin: (category?: string) => void;
  start: string;
}) {
  const resume = useLocation().state?.resume as string | undefined;
  const [scene, setScene] = useState(0);
  const menu = useHoverDropdown();
  const menuOpen = menu.open;
  const menuButton = useRef<HTMLButtonElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  const navigate = useNavigate();

  function transitionTo(to: string, focusSelector?: string) {
    return (event: MouseEvent<HTMLAnchorElement>) => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
      event.preventDefault();
      runViewTransition(() => navigate(to), focusSelector);
    };
  }

  function stepScene(delta: number) {
    runViewTransition(() => setScene((current) => (current + delta + scenes.length) % scenes.length));
  }

  async function demo(category?: string) {
    if (busy) return;
    setBusy(true);
    setError(undefined);
    try {
      await createSampleWorkspace();
      runViewTransition(() => onLogin(category), 'main h1');
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }

  function watch() {
    const video = document.querySelector<HTMLVideoElement>('#tour video');
    if (video) {
      video.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      video.currentTime = 0;
      void video.play().catch(() => video.focus());
    }
  }

  const open = () => runViewTransition(() => navigate(authenticated ? start : '/?auth=signin'), 'main h1');
  const active = scenes[scene];

  return (
    <div className="landing-shell landing-redesign">
      <a className="skip" href="#main">Skip to content</a>

      <header className="minimal-header">
        <Link className="brand minimal-brand" to="/" aria-label="WealthWise AI home">
          <BrandMark />
          <span className="brand-name"><BrandWordmark /></span>
        </Link>
        <div
          className="homepage-menu"
          data-open={menuOpen}
          onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget)) menu.close();
          }}
          onKeyDown={(event) => {
            if (event.key !== 'Escape' || !menuOpen) return;
            event.preventDefault();
            menu.close();
            menuButton.current?.focus();
          }}
        >
          <button
            type="button"
            className="homepage-menu-trigger"
            ref={menuButton}
            aria-expanded={menuOpen}
            aria-controls="homepage-menu"
            {...menu.triggerHover}
            onClick={menu.toggle}
          >
            <span aria-hidden="true"><i /><i /></span>{menuOpen ? "Close menu" : "Menu"}
          </button>
          <div {...menu.popupHover} className="homepage-menu-panel" id="homepage-menu" aria-hidden={!menuOpen}>
            <nav aria-label="Primary navigation">
              <a href="#how-it-works" tabIndex={menuOpen ? 0 : -1} onClick={() => menu.close()}>Video tour</a>
              <a href="#features" tabIndex={menuOpen ? 0 : -1} onClick={() => menu.close()}>Finance tools</a>
              <a href="#roadmap" tabIndex={menuOpen ? 0 : -1} onClick={() => menu.close()}>Launch and privacy</a>
            </nav>
          </div>
        </div>
        <div className="minimal-header-actions">
          <ThemeToggle />
          {preview && !authenticated ? (
            <a className="landing-signin" href="#tour">Watch tour</a>
          ) : authenticated ? (
            <button type="button" className="primary minimal-header-cta" onClick={open}>Open dashboard</button>
          ) : (
            <Link className="landing-signin" to="/?auth=signin" onClick={transitionTo('/?auth=signin', '.auth-form h1')}>
              Sign in
            </Link>
          )}
        </div>
      </header>

      <main id="main" className="minimal-main">
        <section className="minimal-hero" aria-label="Introducing WealthWise AI">
          <div className="minimal-hero-copy">
            <span className="launch-eyebrow">
              <i className="launch-dot" aria-hidden="true" />
              Sample workspace
            </span>
            <h1 aria-label="Know what you have left after bills.">
              <StaggerText lines={[['Know what'], ['you have left'], [<em>after bills.</em>]]} />
            </h1>
            <p>
              Track household spending, budget for EMIs, and see what you have left to save. Try it with fictional data.
            </p>
            <div className="minimal-cta-row">
              {preview && !authenticated ? (
                <>
                  <button type="button" className="primary minimal-primary" onClick={() => void demo()} disabled={busy}>
                    {busy ? 'Preparing demo…' : 'Explore with sample data'}
                  </button>
                  <button type="button" className="minimal-secondary" onClick={watch}>
                    Watch the tour <span aria-hidden="true">↗</span>
                  </button>
                </>
              ) : authenticated ? (
                <button type="button" className="primary minimal-primary" onClick={open}>
                  Open your dashboard <span aria-hidden="true">↗</span>
                </button>
              ) : (
                <>
                  <button type="button" className="primary minimal-primary" onClick={() => void demo()} disabled={busy}>
                    {busy ? 'Preparing demo…' : 'Explore with sample data'}
                    {!busy && <span aria-hidden="true">↗</span>}
                  </button>
                  <Link
                    className="minimal-secondary"
                    to="/?auth=signup"
                    onClick={transitionTo('/?auth=signup', '.auth-form h1')}
                  >
                    Create account
                  </Link>
                </>
              )}
            </div>
            {authenticated && resume && (
              <Link className="tour-resume" to={resume} onClick={transitionTo(resume, 'main h1')}>
                Continue where you left off →
              </Link>
            )}
            <ErrorText error={error} />
          </div>

          <figure className="poster-stage" aria-label="Interactive finance preview">
            <div className="poster-backdrop" aria-hidden="true">
              <div className="copper-art">
                <div className="copper-art-ring">
                  <img src="/visual/wealthwise-copper-card.webp" alt="" />
                </div>
                <img className="copper-art-card" src="/visual/wealthwise-copper-card.webp" alt="" fetchPriority="high" />
              </div>
            </div>
            <div className="finance-scene" data-scene={scene}>
              <span className="scene-kicker">Sample ledger</span>
              <h2>{active.title}</h2>
              <strong>{active.amount}</strong>
              <div className="finance-bars" aria-hidden="true">
                {active.bars.map((height, index) => (
                  <i key={`${scene}-${index}`} style={{ height: `${height}%`, animationDelay: `${index * 40}ms` }} />
                ))}
              </div>
              <p>{active.detail}</p>
              {scene===0&&<button type="button" className="sample-budget-link" disabled={busy} onClick={()=>authenticated?navigate('/transactions',{state:{category:'Food'}}):void demo('Food')}>Food budget at 97% · Review spending</button>}
            </div>
            <figcaption className="poster-controls">
              <button type="button" onClick={() => stepScene(-1)} aria-label="Previous finance example">←</button>
              <span aria-live="polite">
                {active.title} · <em>{String(scene + 1).padStart(2, '0')} / {String(scenes.length).padStart(2, '0')}</em>
              </span>
              <button type="button" onClick={() => stepScene(1)} aria-label="Next finance example">→</button>
            </figcaption>
          </figure>
        </section>

        <section id="how-it-works" className="minimal-tour-band homepage-bento landing-reveal" tabIndex={-1} aria-labelledby="walkthrough-heading">
          <div className="tour-column">
            <h2 id="walkthrough-heading">Take the 50-second tour</h2>
            <p>Pick a chapter or turn on sound in the player.</p>
            <ProductTour />
          </div>
          <div id="features" className="pillars-column" tabIndex={-1}>
            <h2>Finance tools</h2>
            <div className="pillar-grid">
              {pillars.map((pillar) => (
                <article key={pillar.index} className="pillar-item">
                  <h3>{pillar.title}</h3>
                  <p>{pillar.desc}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="roadmap" className="minimal-accordion landing-reveal" aria-label="Launch status and privacy">
          <details className="launch-disclosure">
            <summary>
              <span className="disclosure-icon" aria-hidden="true" />
              <span className="disclosure-copy">
                <span className="editorial-serif disclosure-title">Launching soon &amp; privacy</span>
                <span className="disclosure-sub">Sample data and document handling</span>
              </span>
            </summary>
            <div className="disclosure-panel">
              <p>
                WealthWise AI is preparing for public release. Right now you can explore the complete interface with fictional sample data and watch the guided tour—no bank login or real financial information required.
              </p>
              <p>
                Every calculation runs deterministically on the backend, AI answers cite exact retrieved excerpts from uploaded documents, and six Indian locales (English, Hindi, Marathi, Bengali, Telugu, and Tamil) are supported out of the box.
              </p>
            </div>
          </details>
        </section>
      </main>

      <footer className="minimal-footer homepage-reveal-footer">
        <div className="homepage-footer-inner">
          <div className="homepage-footer-brand">
            <Link className="brand minimal-brand" to="/">
              <BrandMark />
              <span>WealthWise AI</span>
            </Link>
            <p>Personal and family finance</p>
          </div>
          <nav className="homepage-footer-nav" aria-label="Footer navigation">
            <a href="#how-it-works">Video tour</a>
            <a href="#features">Finance tools</a>
            <a href="#roadmap">Launch and privacy</a>
          </nav>
          <div className="homepage-footer-bar">
            <span>{preview ? 'Public preview' : 'Local workspace'}</span>
            <a href="#main">Back to top <span aria-hidden="true">↑</span></a>
          </div>
        </div>
      </footer>
    </div>
  );
}
