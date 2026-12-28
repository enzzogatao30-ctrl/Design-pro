export default function Loading() {
  return <main aria-busy="true" aria-label="Carregando">{[1, 2, 3].map((i) => <div key={i} className="card h-28 animate-pulse" />)}</main>;
}
