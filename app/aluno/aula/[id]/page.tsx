import { notFound, redirect } from 'next/navigation';
import { createClient } from '@supabase/supabase-js';
import { db } from '@/lib/supabase';
import { toggleDone } from '../../../actions';
import { Submit } from '@/components/ui';
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sb = await db();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) redirect('/entrar');
  // RLS: só retorna a aula se houver matrícula ativa
  const { data: l } = await sb.from('lessons').select('*,materials(id,title,path)').eq('id', id).maybeSingle();
  if (!l) notFound();
  const { data: done } = await sb.from('progress').select('lesson_id').eq('user_id', user.id).eq('lesson_id', id).maybeSingle();
  const storage = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!).storage.from('content');
  const sign = async (p: string) => (await storage.createSignedUrl(p, 3600)).data?.signedUrl;
  const video = l.video_path ? await sign(l.video_path) : undefined;
  const files = await Promise.all(l.materials.map(async (m: any) => ({ ...m, url: await sign(m.path) })));
  return <main className="dash"><a href="/aluno" className="text-sm text-muted">← Voltar ao curso</a>
    {video ? <video src={video} controls playsInline preload="metadata" className="w-full aspect-video rounded-lg bg-black" /> : <div className="card">Vídeo ainda não disponível.</div>}
    <h1>{l.title}</h1><p className="text-muted">{l.description}</p>
    <form action={toggleDone}><input type="hidden" name="id" value={id} /><input type="hidden" name="done" value={done ? '1' : ''} /><Submit>{done ? 'Desmarcar conclusão' : 'Marcar como concluída'}</Submit></form>
    {files.length > 0 && <section className="space-y-3"><h2>Materiais</h2>{files.map((f) => <a key={f.id} href={f.url} className="card block">{f.title}</a>)}</section>}
  </main>;
}
