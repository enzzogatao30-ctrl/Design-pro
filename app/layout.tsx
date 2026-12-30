import './globals.css';
export const metadata = { title: 'DESIGN PRO — Design Gráfico do Zero ao Avançado' };
export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="pt-BR"><body><header className="top"><b>DESIGN PRO</b></header>{children}</body></html>;
}
