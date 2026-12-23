// A recording, shown as what it is: something you play, not a row of pictures.
import { useEffect, useState } from 'react';
import { Pause, Play, X } from 'lucide-react';
import { Button } from '../components/graphical';
import { said, type Frame } from './Snap';

const round = { width: 28, height: 28, minHeight: 0, padding: 0, borderRadius: 'var(--radius-full)', flex: 'none' } as const;
const clock = (ms: number) => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;

export function Clip({ frames, onRemove }: { frames: Frame[]; onRemove: () => void }) {
  const [at, setAt] = useState(0);
  const [playing, setPlaying] = useState(false);
  const last = frames.length - 1, now = frames[Math.min(at, last)];

  useEffect(() => { setAt(0); setPlaying(false); }, [frames]);
  // Playing steps through the moments at an even pace: what happened matters, not how long you paused between.
  useEffect(() => {
    if (!playing) return;
    if (at >= last) { setPlaying(false); return; }
    const timer = setTimeout(() => setAt(i => i + 1), 900);
    return () => clearTimeout(timer);
  }, [playing, at, last]);

  return (
    <figure className="clip" id="clip">
      <div className="clip-screen">
        <img src={now.image} alt={`Moment ${at + 1} of ${frames.length}. ${said(now)}`} />
        <span className="clip-tag"><span className="pill-dot bad" aria-hidden="true" />Recording · {clock(frames[last].at)}</span>
        <Button variant="secondary" id="unclip" className="unsnap" style={{ ...round, width: 24, height: 24 }} aria-label="Remove the recording" onClick={onRemove}><X size={14} aria-hidden="true" /></Button>
      </div>
      <div className="clip-bar">
        <Button variant="secondary" id="clipPlay" style={round} aria-label={playing ? 'Pause' : 'Play the recording'} onClick={() => { if (!playing && at >= last) setAt(0); setPlaying(!playing); }}>
          {playing ? <Pause size={14} aria-hidden="true" /> : <Play size={14} aria-hidden="true" />}
        </Button>
        <ol className="clip-track">
          {frames.map((f, i) => (
            <li key={i}>
              <button type="button" className={i === at ? 'tick on' : 'tick'} title={`${i + 1}. ${said(f)}`} aria-label={`Moment ${i + 1}: ${said(f)}`} aria-current={i === at}
                onClick={() => { setPlaying(false); setAt(i); }} />
            </li>
          ))}
        </ol>
        <span className="clip-count" id="clipCount">{at + 1} of {frames.length}</span>
      </div>
      <figcaption id="clipSays">{said(now)}</figcaption>
    </figure>
  );
}
