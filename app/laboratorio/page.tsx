import { redirect } from 'next/navigation';
import { db } from '@/lib/supabase';
import { CATS, LEVELS, sign } from '@/lib/lab';
import { like } from '../actions';
import { Submit, Toast } from '@/components/ui';
const STATUS: Record<string, string> = { sent: 'Aguardando avaliação', approved: 'Concluído', redo: 'Refazer' };
export default async function Page({ searchParams }: { searchParams: Promise<{ c?: string; n?: string; m?: string }> }) {
  const sb = await db();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) redirect('/entrar');
  if (!(await sb.rpc('has_access')).data) redirect('/aluno?m=O+Laboratório+abre+após+a+aprovação+do+pagamento');
  const { c, n, m } = await searchParams;
  let q = sb.from('challenges').select('*').order('closed').order('created_at', { ascending: false });
  if (c) q = q.eq('category', c);
  if (n) q = q.eq('level', n);
  const [{ data: list }, { data: mine }, { data: shared }] = await Promise.all([q,
    sb.from('submissions').select('*,challenges(title)').eq('user_id', user.id).order('created_at', { ascending: false }), sb.rpc('gallery')]);
  const cards = await Promise.all((list ?? []).map(async (x) => ({ ...x, url: await sign(x.cover_path) })));
  const history = await Promise.all((mine ?? []).map(async (x) => ({ ...x, url: await sign(x.path) })));
  const works = await Promise.all((shared ?? []).map(async (x: any) => ({ ...x, url: await sign(x.path) })));
  const done = new Set(mine?.filter((x) => x.status === 'approved').map((x) => x.challenge_id)).size;
  const select = (name: string, items: string[], v: string | undefined, all: string) => <select name={name} defaultValue={v} aria-label={all}><option value="">{all}</option>{items.map((i) => <option key={i}>{i}</option>)}</select>;
  return <main><h1>Laboratório de Design</h1><Toast m={m} />
    <section className="g">{[['Primeira peça', 1], ['Ritmo de estúdio', 3], ['Portfólio em formação', 10]].map(([t, goal]) => <div key={t} className={`card ${done >= +goal ? 'won' : 'm'}`}><h2>{t}</h2><p>{Math.min(done, +goal)}/{goal} desafios concluídos</p></div>)}</section>
    <form className="g">{select('c', CATS, c, 'Todas as categorias')}{select('n', LEVELS, n, 'Todos os níveis')}<button>Filtrar</button></form>
    <section className="g">{cards.map((x) => <a key={x.id} href={`/laboratorio/${x.id}`} className="card">{x.url && <img className="shot" src={x.url} alt="Referência" />}<p className="m">{x.category} · {x.level}{x.closed && ' · encerrado'}</p><h2>{x.title}</h2></a>)}</section>
    {!cards.length && <p className="card m">Nenhum desafio com esses filtros.</p>}
    <h2>Meus envios</h2><section className="g">{history.map((x) => <article key={x.id} className="card"><img className="shot" src={x.url} alt={x.title} /><h2>{x.title}</h2><p className="m">{x.challenges?.title} · {STATUS[x.status]}</p>{x.feedback && <p>{x.feedback}</p>}</article>)}</section>
    <h2 id="galeria">Galeria</h2><section className="g">{works.map((x) => <article key={x.id} className="card"><img className="shot" src={x.url} alt={x.title} /><p>{x.title} · {x.author}</p>
      <form action={like}><input type="hidden" name="id" value={x.id} /><input type="hidden" name="liked" value={x.liked ? '1' : ''} /><Submit className="btn-ghost" aria-pressed={x.liked}>{x.liked ? 'Curtido' : 'Curtir'} · {x.likes}</Submit></form></article>)}</section>
  </main>;
}
