import { headers } from 'next/headers';
import { createHash } from 'crypto';
import { service } from './lab';
export const hash = (v: string | Uint8Array) => createHash('sha256').update(v).digest('hex');
// cabeçalho definido pela hospedagem (Netlify ou Vercel), para o limite de tentativas não ser burlado
export const ip = async () => {
  const h = await headers();
  return h.get(process.env.VERCEL ? 'x-forwarded-for' : 'x-nf-client-connection-ip')?.split(',')[0].trim() || 'desconhecido';
};
export async function limit(key: string, max: number, secs: number) {
  const { data } = await service().rpc('rate_ok', { p_key: hash(key), p_max: max, p_secs: secs });
  return data === true; // falha fechada
}
export const log = async (actor: string | null, action: string, target = '') =>
  service().rpc('log_event', { p_actor: actor, p_action: action, p_target: target, p_ip: await ip() });
