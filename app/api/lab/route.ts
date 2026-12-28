import sharp from 'sharp';
import { limit } from '@/lib/security';
import { db } from '@/lib/supabase';
import { service } from '@/lib/lab';
export async function POST(req: Request) {
  const site = process.env.NEXT_PUBLIC_SITE_URL!;
  if (req.headers.get('origin') !== site) return new Response('Origem inválida', { status: 403 });
  const back = (p: string, m: string) => Response.redirect(new URL(`${p}?m=${encodeURIComponent(m)}`, site), 303);
  const length = Number(req.headers.get('content-length'));
  if (!length || length > 4_200_000) return back('/laboratorio', 'Imagem acima de 4 MB');
  const sb = await db();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return back('/entrar', 'Faça login');
  if (!(await limit(`lab:${user.id}`, 20, 3600))) return back('/laboratorio', 'Muitos envios. Aguarde');
  const f = await req.formData();
  const cover = f.get('kind') === 'cover';
  const dest = cover ? '/admin/laboratorio' : '/laboratorio';
  const { data: allowed } = await sb.rpc(cover ? 'is_admin' : 'has_access');
  const file = f.get('file');
  if (!allowed || !(file instanceof File)) return back(dest, 'Envio não permitido');
  let b: Uint8Array = new Uint8Array(await file.arrayBuffer());
  const ext = [0xff, 0xd8, 0xff].every((x, i) => b[i] === x) ? 'jpg' : [0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10].every((x, i) => b[i] === x) ? 'png' : null;
  if (!ext) return back(dest, 'Envie uma imagem JPG ou PNG');
  // recodifica: remove EXIF/GPS e conteúdo anexado
  try { b = await sharp(b).rotate().toBuffer(); } catch { return back(dest, 'Imagem inválida'); }
  if (b.length > 4_194_304) return back(dest, 'Imagem acima de 4 MB');
  const path = `${cover ? 'covers' : user.id}/${crypto.randomUUID()}.${ext}`;
  const store = service().storage.from('lab');
  if ((await store.upload(path, b, { contentType: ext === 'jpg' ? 'image/jpeg' : 'image/png' })).error) return back(dest, 'Falha no envio');
  const id = String(f.get('challenge'));
  const { error } = cover
    ? await sb.from('challenges').update({ cover_path: path }).eq('id', id).select('id').single()
    : await service().rpc('submit_project', { p_user: user.id, p_challenge: id, p_path: path, p_title: String(f.get('title')).slice(0, 100), p_public: f.get('public') === 'on' });
  if (error) { await store.remove([path]); return back(dest, 'Não registrado: desafio encerrado ou limite de 5 envios'); }
  return back(dest, 'Imagem enviada');
}
