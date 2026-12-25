// Keys as keycaps, with an icon where the key has one (Shift, Command, the arrows). Used wherever a shortcut is shown,
// so a key looks the same in the Backstage menu and in the list of keys.
import { Fragment } from 'react';
import { ArrowBigUp, ArrowLeft, ArrowRight, Command } from 'lucide-react';

const ICON = { Shift: ArrowBigUp, Cmd: Command, '←': ArrowLeft, '→': ArrowRight } as const;

/** `keys` is how the key is written for a person: "M", "Shift M", "Cmd Shift C", "A, R", "← →". A comma is "or". */
export function Keycaps({ keys }: { keys: string }) {
  return (
    <span className="keycaps" role="img" aria-label={keys.replace(/Cmd/g, 'Command').replace(/ /g, ' plus ').replace(/, plus /g, ' or ')}>
      {keys.split(', ').map((chord, i) => (
        <Fragment key={i}>
          {i > 0 && <span className="keycaps-or" aria-hidden="true">or</span>}
          {chord.split(' ').map((word, k) => {
            const Icon = ICON[word as keyof typeof ICON];
            return <kbd key={k} className="keycap" aria-hidden="true">{Icon ? <Icon size={12} /> : word}</kbd>;
          })}
        </Fragment>
      ))}
    </span>
  );
}
