import { useEffect, useRef, useState } from 'react';

function currentTheme() {
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
}

export function GoaPortal() {
  const [theme, setTheme] = useState(currentTheme);
  const frame = useRef<HTMLElement>(null);
  const player = useRef<HTMLVideoElement>(null);
  const [requested, setRequested] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [ended, setEnded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [visible, setVisible] = useState(false);
  const asset = `/visual/goa-portal-${theme}`;

  useEffect(() => {
    const root = document.documentElement;
    const observer = new MutationObserver(() => setTheme(currentTheme()));
    observer.observe(root, { attributes: true, attributeFilter: ['data-theme'] });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const synchronize = () => setRequested(!motion.matches);
    synchronize();
    motion.addEventListener('change', synchronize);
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { threshold: 0.25 });
    if (frame.current) observer.observe(frame.current);
    return () => {
      motion.removeEventListener('change', synchronize);
      observer.disconnect();
    };
  }, []);

  useEffect(() => {
    const video = player.current;
    if (!video || ended || failed) return;
    if (requested && visible) {
      void video.play().catch(() => {});
    } else {
      video.pause();
    }
  }, [requested, visible, ended, failed, theme]);

  function togglePlayback() {
    const video = player.current;
    if (!video) return;
    if (!video.paused) {
      setRequested(false);
      video.pause();
      return;
    }
    if (video.ended) video.currentTime = 0;
    setEnded(false);
    setRequested(true);
    void video.play().catch(() => setRequested(false));
  }

  return (
    <figure className="homepage-portal" ref={frame} aria-label="A family saves ₹60,000 for a holiday in Goa and steps through a TV portal with their luggage">
      <video
        className="homepage-portal-video"
        ref={player}
        src={asset + '.mp4'}
        poster={asset + '.webp'}
        width={980}
        height={854}
        preload="none"
        muted
        playsInline
        aria-hidden="true"
        onLoadedMetadata={(event) => {
          if (ended) event.currentTarget.currentTime = event.currentTarget.duration;
        }}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => {
          setPlaying(false);
          setEnded(true);
        }}
        onError={() => {
          setPlaying(false);
          setFailed(true);
        }}
      />
      {!failed && (
        <button type="button" className="homepage-portal-control" onClick={togglePlayback}>
          {playing ? 'Pause animation' : ended ? 'Replay animation' : 'Play animation'}
        </button>
      )}
    </figure>
  );
}
