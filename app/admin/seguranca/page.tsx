import { redirect } from 'next/navigation';
import { db } from '@/lib/supabase';
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sb = await db();
  if (!(await sb.rpc('is_admin')).data) redirect('/aluno');
  const f = await searchParams;
  let q = sb.from('audit_logs').select('id,at,action,actor,target,ip').order('id', { ascending: false }).limit(100);
  if (f.acao) q = q.eq('action', f.acao);
  if (f.usuario) q = q.eq('actor', f.usuario);
  if (f.de) q = q.gte('at', f.de);
  if (f.ate) q = q.lte('at', `${f.ate}T23:59:59`);
  const since = new Date(Date.now() - 864e5).toISOString();
  const [{ data }, { count }] = await Promise.all([q, sb.from('audit_logs').select('id', { count: 'exact', head: true }).in('action', ['login_failed', 'mfa_failed', 'rate_limited']).gte('at', since)]);
  return <main className="dash"><h1>Segurança</h1><p className="card">Falhas e bloqueios nas últimas 24 h: {count ?? 0}</p>
    <form className="g"><input name="acao" placeholder="Evento (ex.: login_failed)" defaultValue={f.acao} /><input name="usuario" placeholder="ID do usuário" defaultValue={f.usuario} />
      <input type="date" name="de" aria-label="De" defaultValue={f.de} /><input type="date" name="ate" aria-label="Até" defaultValue={f.ate} /><button>Filtrar</button></form>
    {data?.map((l) => <p key={l.id} className="card" style={{ overflowWrap: 'anywhere' }}>{new Date(l.at).toLocaleString('pt-BR', { timeZone: 'America/Bahia' })} · {l.action}<span className="m">{l.actor} {l.target} {l.ip}</span></p>)}
  </main>;
}
