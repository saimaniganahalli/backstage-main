// What Claude actually read from a file: which lines, the rules or log entries in them, and the words themselves.
// Shown only when you press the file's chip.
export type ReadPart = { /** The first line, when a file was opened; a command's output has none. */ from?: number; text: string };

// A clause as a contracts file writes it, "**§1.3 No literals.**", and a log entry as a heading.
const CLAUSE = /^\*\*(§\d+\.\d+)\s+(.+?)\*\*/gm, ENTRY = /^###\s+(.+)$/gm;

const lines = (p: ReadPart) => (p.from ? `Lines ${p.from} to ${p.from + p.text.replace(/\n$/, '').split('\n').length - 1}` : 'What the command printed');

export function ReadText({ parts, kind, named }: { parts: ReadPart[]; kind: string; /** Clause numbers Claude wrote in this request. */ named: Set<string> }) {
  const all = parts.map(p => p.text).join('\n');
  const found = kind === 'contracts' ? [...all.matchAll(CLAUSE)].map(m => ({ id: m[1], words: m[2].replace(/\.$/, '') }))
    : kind === 'log' ? [...all.matchAll(ENTRY)].map(m => ({ id: '', words: m[1] })) : [];
  // The ones Claude then named come first: those are what it says it went by.
  const rows = [...found.filter(f => named.has(f.id)), ...found.filter(f => !named.has(f.id))];
  return (
    <div className="read-what">
      {rows.length > 0 && (
        <>
          <b>{kind === 'contracts' ? 'Clauses in what was read' : 'Entries in what was read'}</b>
          <ul>{rows.map((f, k) => <li key={k}>{f.id && <span className="id">{f.id}</span>}<span>{f.words}</span>{named.has(f.id) && <span className="chip chip-tag">Claude named it</span>}</li>)}</ul>
        </>
      )}
      {parts.map((p, k) => (
        <div key={k}>
          <b>{lines(p)}</b>
          <pre tabIndex={0}>{p.text}</pre>
        </div>
      ))}
    </div>
  );
}
