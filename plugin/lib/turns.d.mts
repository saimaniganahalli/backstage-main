import type { Request, Row } from '../../screen/src/story';
export function turns(rows: Row[]): Request[];
export function number(rows: Row[], from?: number, last?: number): number;
/** How long the agent worked on a request, in milliseconds, leaving out the time it sat stopped. */
export function worked(q: Request): number;
/** When the agent last did anything for the request. */
export function lastWorked(q: Request): number;
