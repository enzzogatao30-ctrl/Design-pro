import { createHmac, timingSafeEqual } from 'crypto';
import { service } from '@/lib/lab';
import { log } from '@/lib/security';
const UUID = /^[0-9a-f]{8}-([0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
export async function POST(req: Request) {
  const secret = process.env.CAKTO_WEBHOOK_SECRET, product = process.env.CAKTO_PRODUCT_ID;
  if (!secret || !product) return new Response('não configurado', { status: 500 });
  if (Number(req.headers.get('content-length')) > 200_000) return new Response(null, { status: 413 });
  const raw = await req.text();
  const time = req.headers.get('x-cakto-timestamp') ?? '';
  const got = Buffer.from(req.headers.get('x-cakto-signature') ?? '');
  const want = Buffer.from('v1=' + createHmac('sha256', secret).update(`${time}.${raw}`).digest('hex'));
  if (!(Math.abs(Date.now() / 1000 - Number(time)) <= 300) || got.length !== want.length || !timingSafeEqual(got, want))
    return new Response('assinatura inválida', { status: 401 });
  const { event, data } = JSON.parse(raw);
  if (!['purchase_approved', 'refund', 'chargeback'].includes(event)) return new Response('ignorado');
  for (const d of [data].flat()) {
    if (d?.product?.id !== product || !d.id) continue;
    const approve = event === 'purchase_approved';
    if (approve && (d.status !== 'paid' || d.currency !== 'BRL')) continue;
    const { data: result, error } = approve
      ? await service().rpc('confirm_payment', { p_order: UUID.test(d.callback) ? d.callback : null, p_ref: String(d.id), p_cents: Math.round(Number(d.amount) * 100) })
      : await service().rpc('revoke_payment', { p_ref: String(d.id) });
    // a Cakto não reenvia sozinha após erro: reenviar pelo histórico de eventos
    if (error) return new Response('erro', { status: 500 });
    await log(null, `cakto_${result}`, String(d.id));
  }
  return new Response('ok');
}
