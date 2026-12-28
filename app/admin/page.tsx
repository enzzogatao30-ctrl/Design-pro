import { redirect } from 'next/navigation';
import { db } from '@/lib/supabase';
import { Toast } from '@/components/ui';
export default async function Page({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const sb = await db();
  const { data: isAdmin } = await sb.rpc('is_admin');
  if (!isAdmin) redirect('/aluno');
  const { m } = await searchParams;
  const { data: recent } = await sb.from('orders').select('id,status,amount_cents,gateway_ref,profiles!orders_user_id_fkey(full_name)').order('created_at', { ascending: false }).limit(30);
  const [{ data: stats }, { count: students }] = await Promise.all([
    sb.from('orders').select('status,amount_cents'), sb.from('profiles').select('id', { count: 'exact', head: true }).eq('role', 'student')]);
  const n = (st: string) => stats?.filter((o) => o.status === st).length ?? 0;
  const revenue = stats?.filter((o) => o.status === 'approved').reduce((t, o) => t + o.amount_cents, 0) ?? 0;
  const chart = [['Aguardando', n('awaiting_payment')], ['Em análise', n('under_review')], ['Aprovados', n('approved')], ['Recusados', n('rejected')]] as const;
  return <main className="dash"><h1>Administração</h1><a className="btn btn-ghost" href="/admin/seguranca">Segurança</a><a className="btn btn-ghost" href="/admin/laboratorio">Laboratório de Design</a><Toast m={m} />
    <section className="grid grid-cols-2 gap-3">{[['Alunos', students ?? 0], ['Receita aprovada', (revenue / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })]].map(([k, v]) => <div key={k} className="card"><p className="text-sm text-muted">{k}</p><p className="text-2xl font-semibold">{v}</p></div>)}</section>
    <section className="card"><h2>Pedidos por situação</h2>{chart.map(([k, v]) => <div key={k}><p className="text-sm">{k}: {v}</p><div className="bar"><i style={{ width: `${stats?.length ? v / stats.length * 100 : 0}%` }} /></div></div>)}</section>
    <h2>Pedidos recentes</h2>{recent?.map((o: any) => <p key={o.id} className="card">{o.profiles?.full_name} · R$ {(o.amount_cents / 100).toFixed(2)} · {o.status}<span className="m">pedido {o.id.slice(0, 8)} {o.gateway_ref && `· Cakto ${o.gateway_ref}`}</span></p>)}</main>;
}
