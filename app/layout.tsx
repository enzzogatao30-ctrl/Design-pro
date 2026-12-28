import './globals.css';
export const dynamic = 'force-dynamic'; // CSP com nonce
export const metadata = { title: 'DESIGN PRO — Design Gráfico do Zero ao Avançado' };
export const viewport = { themeColor: '#0b0b0f' };
const links = [['/', 'Início'], ['/aluno', 'Meu curso'], ['/laboratorio', 'Laboratório'], ['/entrar', 'Entrar']];
export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="pt-BR"><body>
    <header className="top"><a href="/"><b>DESIGN PRO</b></a><div>{links.slice(1).map(([h, l]) => <a key={h} href={h}>{l}</a>)}</div></header>
    {children}
    <nav aria-label="Menu móvel" className="tabs">{links.map(([h, l]) => <a key={h} href={h}>{l}</a>)}</nav>
  </body></html>;
}
