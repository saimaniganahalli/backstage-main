// Held edits: one survives a restart, Keep approves it, Undo puts the file back and checks it, a passed deadline
// does the same, and what is written down is readable by you alone. patch-daemon already proves all five against
// a real daemon, so this runs it under the guard's name; it is not listed twice in scripts/verify/all.sh.
//   node test/guard-holds.mjs
import './patch-daemon.mjs';
