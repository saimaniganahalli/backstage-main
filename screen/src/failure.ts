// What to say when a press did not work. One place, so Backstage being down is said the same way everywhere, and
// a refusal says what happened and what to do, not only that something failed.

/** Backstage itself cannot be reached. Said the same under the canvas, in a panel and in the note box. */
export const DOWN = 'Backstage is not running. Type /backstage in the chat to start it.';

export type Failure = { say: string; /** Whether sending the same thing again could work. */ again: boolean };

/** In words, why the daemon refused. It names its reasons in short lower-case phrases; a sentence it wrote itself is kept. */
export function whyNot(status: number, error?: string): Failure {
  const e = String(error || '').trim();
  if (status === 403) return { say: 'This screen is not paired, so Backstage did not send it. Pair this screen, then send again.', again: false };
  if (/no such chat/i.test(e)) return { say: 'Backstage is not watching that chat any more. Type /backstage in it, then send again.', again: false };
  if (/no such hold/i.test(e)) return { say: 'That edit has already been dealt with.', again: false };
  if (/empty note/i.test(e)) return { say: 'There is nothing to send yet. Write a note first.', again: false };
  if (/could not be read/i.test(e)) return { say: 'A picture could not be read. Take it again or take it off, then send.', again: false };
  if (/no longer be pointed at/i.test(e)) return { say: 'What you pointed at has gone. Point at it again.', again: false };
  if (status === 413) return { say: 'That is too big to send. Take a picture off or shorten the note.', again: false };
  if (status >= 500) return { say: 'Backstage hit a problem and did not send that. Try again. If it keeps happening, type /backstage status in the chat.', again: true };
  // A sentence the daemon wrote for a person ("Pair this screen first.") is already the right thing to say.
  if (/^[A-Z][^]*[.!?]$/.test(e)) return { say: e, again: false };
  return { say: 'That did not work, and Backstage did not say why. Try again.', again: true };
}

export type Sent = { ok: true; res: Response; json: any } | ({ ok: false; res?: Response } & Failure);

/** A POST to Backstage that says what went wrong in words. The note is the caller's to keep when it did not go. */
export async function tryPost(path: string, body: object, headers: Record<string, string> = {}): Promise<Sent> {
  let res: Response;
  try {
    res = await fetch(path, { method: 'POST', headers: { 'content-type': 'application/json', 'x-backstage': '1', ...headers }, body: JSON.stringify(body) });
  } catch {
    return { ok: false, say: DOWN, again: true };
  }
  const json = await res.json().catch(() => ({}));
  // The same signal useFeed's post gives: a refusal can mean this browser's key was dropped.
  if (res.status === 403 && typeof window !== 'undefined') dispatchEvent(new Event('backstage-refused'));
  if (res.ok) return { ok: true, res, json };
  return { ok: false, res, ...whyNot(res.status, json?.error) };
}
