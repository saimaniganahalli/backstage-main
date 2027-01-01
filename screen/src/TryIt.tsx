// After a change, see it behave: Backstage tries it on a copy of your page, or you use it while Backstage keeps a
// picture of each step. Then it asks whether it behaves how you wanted. Leaving it alone changes nothing.
import { Button } from '../components/graphical';
import { Crop } from './Proof';

export type Tried = 'ask' | 'showing' | 'recording' | 'answer' | 'none' | 'yes' | 'no';
/** One thing Backstage did to the change: the page afterwards, and what the page said that it had not said before. */
export type Acted = { image: string; kind: string; name: string; at: number; said?: string | null };
type Box = { x: number; y: number; w: number; h: number };

const DID: Record<string, string> = { start: 'Before anything', tried_type: 'Typed in', tried_click: 'Pressed', tried_hover: 'Pointed at' };
const did = (f: Acted) => (DID[f.kind] || 'Then') + (f.name ? ` “${f.name}”` : '');

export function TryIt({ state, acted, skipped, box, onShow, onTry, onYes, onNo }: { state: Tried; acted?: Acted[]; /** Buttons left alone because they send a form. */ skipped?: string[]; box: Box; onShow: () => void; onTry: () => void; onYes: () => void; onNo: () => void }) {
  // While you are recording, the bar above says so and holds Stop.
  if (state === 'recording') return null;
  const own = <Button variant="secondary" id="tryBtn" title="Use your app. Backstage keeps a picture of each step" onClick={onTry}>Try it</Button>;
  return (
    <div className="proof tryit" id="tryit">
      {state === 'ask' && <>
        <p className="proof-note">Why don’t you try it?</p>
        <div className="proof-acts">
          <Button variant="secondary" id="showBtn" title="Backstage types and presses what changed, on a copy of your page. Nothing is saved" onClick={onShow}>Show me</Button>
          {own}
        </div>
      </>}
      {state === 'showing' && <p className="proof-note" role="status">Trying it on a copy of your page…</p>}
      {state === 'none' && <>
        <p className="proof-note">Nothing here can be typed in or pressed.</p>
        <div className="proof-acts">{own}</div>
      </>}
      {state === 'answer' && <>
        {acted && (
          <ol className="acted" aria-label="What Backstage tried">
            {acted.map((f, i) => (
              <li key={i}>
                <Crop src={f.image} box={box} label={did(f)} alt={`Your page: ${did(f)}`} />
                {f.said && <p className="proof-say">It said: {f.said}</p>}
              </li>
            ))}
          </ol>
        )}
        {!!skipped?.length && <p className="proof-said">Not pressed, as it sends a form: {skipped.join(', ')}.</p>}
        <p className="proof-note">Does it behave how you wanted?</p>
        <div className="proof-acts">
          <Button variant="secondary" id="tryYes" onClick={onYes}>Yes</Button>
          <Button variant="secondary" id="tryNo" onClick={onNo}>No</Button>
          <Button variant="ghost" id="tryAgain" onClick={onTry}>{acted ? 'Try it yourself' : 'Try again'}</Button>
        </div>
      </>}
      {state === 'yes' && <p className="proof-said">You said it behaves how you wanted.</p>}
      {state === 'no' && <p className="proof-said">Sent back, with your recording.</p>}
    </div>
  );
}
