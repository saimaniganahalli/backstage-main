// Where the work has got to, on the canvas itself.
import { DOWN } from './failure';
import { lasted, PHASES, type Stand, type Step } from './story';

export function Status({ step, working, offline, stand = 'working', quietFor = 0 }: { step?: Step; working: boolean; offline: boolean; stand?: Stand; quietFor?: number }) {
  const label = offline ? DOWN
    : !step ? 'Nothing asked yet'
    : step.phase === 3 ? step.doing
    : working && stand === 'quiet' ? `Quiet for ${lasted(quietFor)}. It may still be working`
    : (working ? 'Working · ' : '') + PHASES[step.phase] + (step.broke ? ' · an error showed on the page' : '');
  const tone = offline || step?.broke ? 'bad' : working && stand === 'quiet' ? '' : working ? 'on' : step?.phase === 3 && !step.stopped ? 'done' : '';
  return (
    <div className="pill" role="status">
      <span className={`pill-dot ${tone}`} aria-hidden="true" />
      <span id="doing">{label}</span>
      {/* How long the agent took, once it is done. */}
      {!offline && step?.phase === 3 && !!step.took && <span className="took" id="took">in {lasted(step.took)}</span>}
      {/* The step in plain words, for screen readers: sighted readers have it in the activity log. */}
      {!offline && step && step.phase !== 3 && <span className="sr" id="detail">{step.doing}</span>}
    </div>
  );
}
