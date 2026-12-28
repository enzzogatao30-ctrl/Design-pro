import { redirect } from 'next/navigation';
import { db } from '@/lib/supabase';
import { CATS, LEVELS, sign } from '@/lib/lab';
import { saveChallenge, evaluate } from '../../actions';
import { Submit, Toast } from '@/components/ui';
function Fields({ x }: { x?: any }) {
  return <>{x && <input type="hidden" name="id" value={x.id} />}
    <input name="title" defaultValue={x?.title} placeholder="Título" minLength={3} required />
    <textarea name="brief" defaultValue={x?.brief} placeholder="Briefing" required /><textarea name="objective" defaultValue={x?.objective} placeholder="Objetivo" required />
    <select name="category" defaultValue={x?.category}>{CATS.map((c) => <option key={c}>{c}</option>)}</select>
    <select name="level" defaultValue={x?.level}>{LEVELS.map((c) => <option key={c}>{c}</option>)}</select>
    <label><input type="checkbox" name="closed" defaultChecked={x?.closed} style={{ width: 'auto', minHeight: 0 }} /> Encerrado</label><Submit>Salvar</Submit></>;
}
export default async function Page({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const sb = await db();
  if (!(await sb.rpc('is_admin')).data) redirect('/aluno');
  const { m } = await searchParams;
  const [{ data: list }, { data: subs }] = await Promise.all([sb.from('challenges').select('*').order('created_at', { ascending: false }),
    sb.from('submissions').select('*,challenges(title),profiles(full_name)').eq('status', 'sent').order('created_at').limit(30)]);
  const pending = await Promise.all((subs ?? []).map(async (x) => ({ ...x, url: await sign(x.path) })));
  return <main className="dash"><h1>Desafios</h1><Toast m={m} />
    <h2>Para avaliar ({pending.length})</h2>{pending.map((x) => <form key={x.id} action={evaluate} className="card"><img className="shot" src={x.url} alt={x.title} /><p>{x.profiles?.full_name} · {x.challenges?.title} · {x.title}</p>
      <input type="hidden" name="id" value={x.id} /><textarea name="feedback" placeholder="Feedback" maxLength={2000} required />
      <select name="status"><option value="approved">Aprovar (conclui o desafio)</option><option value="redo">Pedir ajustes</option></select><Submit>Enviar avaliação</Submit></form>)}
    <form action={saveChallenge} className="card"><h2>Novo desafio</h2><Fields /></form>
    {list?.map((x) => <details key={x.id}><summary>{x.title}{x.closed && ' (encerrado)'}</summary><form action={saveChallenge} className="card"><Fields x={x} /></form>
      <form action="/api/lab" method="post" encType="multipart/form-data" className="card"><input type="hidden" name="kind" value="cover" /><input type="hidden" name="challenge" value={x.id} /><input type="file" name="file" accept="image/png,image/jpeg" required /><button>Enviar imagem de referência</button></form></details>)}
  </main>;
}
