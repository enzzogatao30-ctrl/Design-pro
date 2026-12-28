import { notFound } from 'next/navigation';
import { db } from '@/lib/supabase';
import { sign } from '@/lib/lab';
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { data: x } = await (await db()).from('challenges').select('*').eq('id', (await params).id).maybeSingle();
  if (!x) notFound();
  const url = await sign(x.cover_path);
  return <main className="dash"><a href="/laboratorio" className="m">← Laboratório</a><p className="m">{x.category} · {x.level}</p><h1>{x.title}</h1>
    {url && <img src={url} alt="Referência" style={{ maxWidth: '100%' }} />}
    <section className="card"><h2>Briefing</h2><p>{x.brief}</p><h2>Objetivo</h2><p>{x.objective}</p></section>
    {x.closed ? <p className="card">Desafio encerrado.</p> : <form action="/api/lab" method="post" encType="multipart/form-data" className="card">
      <h2>Enviar projeto (JPG ou PNG, até 4 MB)</h2><input type="hidden" name="challenge" value={x.id} /><input name="title" placeholder="Título do projeto" maxLength={100} required />
      <input type="file" name="file" accept="image/png,image/jpeg" required /><label><input type="checkbox" name="public" style={{ width: 'auto', minHeight: 0 }} /> Permitir na galeria após aprovação</label><button>Enviar</button></form>}
  </main>;
}
