// Ship, for someone who does not know GitHub: where the work is, what the button will do, and what comes after.
// Three places, in order, and the one you are about to act on is marked.
import { ExternalLink } from 'lucide-react';
import { Step, Steps } from './Steps';

export function ShipJourney({ pr, main, files, saved, onlyBranch, version, publishes }: {
  /** The request already sent for review, if there is one. */
  pr: { number: number; url: string } | null;
  main: string; files: number; saved: boolean; onlyBranch: boolean;
  /** The version number adding it would release, when it releases one. */
  version: string | null;
  /** Adding it also puts it in front of people. */
  publishes: boolean;
}) {
  const changed = files ? `${files} ${files === 1 ? 'file' : 'files'} changed.` : '';
  const after = `${version ? ` It is released as version ${version}.` : ''}${publishes ? ' This also publishes it.' : ''}`;
  return (
    <Steps id="shipJourney">
      <Step n={1} state="done" title="Made on your computer"
        note={pr ? (files ? `${changed} These newer ones are not sent yet.` : 'Everything here has been sent.') : `${changed} ${saved ? 'A copy is already on GitHub.' : 'Nobody else has it yet.'}`.trim()} />
      {pr ? (
        <Step n={2} state="done" title="Sent for review" note={<>Pull request #{pr.number} is on GitHub. <a href={pr.url} target="_blank" rel="noopener">View it <ExternalLink size={12} aria-hidden="true" /></a></>} />
      ) : (
        <Step n={2} state="current" title={onlyBranch ? 'Save a copy' : 'Send for review'}
          note={onlyBranch ? 'Copies it to GitHub, the website where your project is kept. Nothing else changes.' : 'Makes a “pull request” on GitHub, the website where your project is kept. Nothing live changes.'} />
      )}
      {!onlyBranch && (
        <Step n={3} state={pr ? 'current' : 'todo'} title="Add to the project"
          note={`${pr ? 'When you are happy with it.' : 'Later, and only when you press it.'} It joins “${main}”, the version everyone works from.${after}`} />
      )}
    </Steps>
  );
}
