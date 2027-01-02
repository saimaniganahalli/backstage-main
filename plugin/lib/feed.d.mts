// The shape of what the daemon sends the screen (GET /api/feed), written once for both. Types only: nothing runs
// from this file, and the daemon stays plain .mjs.
export type Frame = { sid: string; file: string; url: string; /** The browser's own error page: the app was down. */ down?: boolean };
export type FileChange = { rel: string; diff?: string; created?: boolean };
export type Row = {
  type: string; t: number; id: number; text: string;
  tool: string; label: string; detail?: string; output?: string; peek?: string; failed?: boolean; design?: string;
  files?: FileChange[]; routes?: string[]; screens?: string[]; also?: number; after?: Frame; before?: Frame;
  region?: { changed?: boolean; x?: number; y?: number; w?: number; h?: number; spots?: { x: number; y: number; w: number; h: number }[] }; overlay?: { present?: boolean; text?: string };
  req?: number; via?: string; deliveredAt?: number; element?: { tag?: string; text?: string };
  /** On the message that began a request: the page as it was then, as it was when the request finished, and whether they differ. */
  began?: Frame; ended?: Frame; overall?: { changed?: boolean };
  /** On the same message: the other pages the request reached, pictured before and after (see Spread.tsx). */
  spread?: unknown;
  /** On a note that pointed at a spot: that spot when it was sent and when the request was done (see Proof.tsx). */
  proof?: { box: { x: number; y: number; w: number; h: number }; before: Frame; after?: Frame; changed?: boolean; missed?: boolean | 'moving'; said?: 'fine' | 'again' };
  state?: string; stopped?: boolean; /** What Backstage or you said about a held edit. */ note?: string; deadline?: number; revert?: string | null; toolUseId?: string; agent?: string | null; agentType?: string | null; source?: string; spot?: string | null;
  /** On a line of Backstage's own: what it sent the agent to read before an edit, or let through unread. */
  /** On a comment: the pictures sent with it, and the comments combined into it. */
  image?: string | null; images?: { file: string; area?: string | null }[]; parts?: { text: string; screen?: string | null; spot?: string | null; image?: string | null; images?: { file: string; area?: string | null }[] }[];
  /** You tried what this request did, and said whether it behaves how you wanted. */
  tried?: { ok: boolean; at: number };
  docs?: { area: 'contracts' | 'log' | 'design'; name: string }[]; through?: boolean;
};
export type Note = { id: number; req?: number; text: string; state: string; image?: string | null; images?: { file: string }[]; clip?: { file: string }[]; measured?: string[] };
export type Waiting = { id: number; req?: number; text: string; picture: boolean; pictures?: string[]; /** When it was written. */ t?: number; /** Read as hard to undo: it waits for the user's own Release now. */ hard?: boolean; /** The notes that were combined into this one, when any were. */ parts?: string[] };
export type Seen = { t: number; id: string };
export type Helper = { id: string; type: string; task: string; call: string | null; start: number; end: number | null; report: string };
export type Feed = {
  loaded?: { t: number; file: string }[]; trailsOn?: boolean;
  helpers?: Helper[];
  trails?: { patterns: { pattern: string; seen: number }[]; file: string; byRequest: Record<string, Record<'looked_for' | 'found' | 'chose' | 'why' | 'not_checked' | 'corrected', string>> };
  same?: boolean; preview?: boolean; sid: string; ws?: string; /** The id in this folder's own address (`/s/ws-…`). */ project?: string; branch?: string; /** The chat, its count of changes and its helpers: "<sid>:<n>:<done>/<all>". */ rev: string | number; now: number; idle?: boolean; stopped?: boolean; problem?: string;
  /** What each of Claude's replies used, priced, and the date the prices were looked up. */
  spend?: import('../../screen/src/spend').Spent[]; priced?: string;
  rows?: Row[]; seen?: Seen[]; notes?: Note[]; queue?: Waiting[]; newer?: string; heldIn?: string;
  canReceive?: boolean; listening?: boolean;
  /** A link that opens this chat where it lives (Conductor), when Backstage knows it. */
  chat?: string | null;
  /** Whether Backstage can run this chat itself when it has gone quiet; why not; whether it is starting it; and why the last try failed. */
  wake?: { can: boolean; why: string | null; running: boolean; failed: string | null; /** You have also messaged this chat elsewhere while Backstage runs it. */ twice?: boolean }; setup?: { server: { url: string; how?: string } | null; /** The design system this project keeps by link: where it is, and what the log calls it. */ design?: { href: string; name: string; /** Connected for the user, because Jev was sure. */ auto?: boolean } | null; /** Jev is switched on for this project. */ jev?: boolean; /** The command that starts this project's app, when Backstage can tell. */ start?: string | null };
};
