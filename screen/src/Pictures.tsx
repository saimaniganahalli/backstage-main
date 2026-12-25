/** What you sent, as small pictures under your words: proof it arrived. Press one to see it whole. */
export function Pictures({ sid, names }: { sid: string; names: string[] }) {
  return (
    <div className="sent-pictures">
      {names.map((name, i) => {
        const src = `/shots/${encodeURIComponent(sid)}/${name}`;
        return <a key={name} href={src} target="_blank" rel="noopener" title="Open the picture"><img src={src} alt={`Picture ${i + 1} you sent`} /></a>;
      })}
    </div>
  );
}
