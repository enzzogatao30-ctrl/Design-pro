# DESIGN PRO
**Versão parcial: não está pronta para produção.**

## Instalar (Node 20.9+)
1. Em um Supabase de teste, rode `supabase/migrations/001_init.sql` e depois `002_public_price.sql` e `003_lab.sql` (define o preço em R$ 25,00).
2. Em Authentication: ative confirmação de e-mail, senha mínima de 10 e adicione `SEU_SITE/auth/callback` às Redirect URLs.
3. Copie `.env.example` para `.env.local`, preencha e rode `npm install && npm run dev`.
4. Cadastre-se, depois no SQL Editor: `update profiles set role='admin' where id='SEU_UUID';` e acesse `/admin`.
5. Preencha preço, chave Pix e recebedor na tabela `settings`.

## Implantar
Netlify, importando o repositório do GitHub (`netlify.toml` já configurado). `NEXT_PUBLIC_SITE_URL` sem barra no final.

## Painel
`/admin` só revisa pagamentos. Aulas e configurações são editadas no Table Editor do Supabase.

## Vídeos e materiais
Envie ao bucket privado `content` e grave o caminho em `lessons.video_path` ou `materials.path`.

## Segurança
O painel admin não usa verificação em duas etapas (`007_no_mfa.sql`).
Rode `004_cancelled.sql` e depois `005_security.sql`, separadamente. No Supabase: confirmação de e-mail, CAPTCHA, limites do Auth, "Secure password change", expiração de sessão (Sessions), proteção contra senhas vazadas e backups.

## Pagamento (Cakto)
O Pix manual foi substituído. Rode `006_cakto.sql`. Variáveis: `CAKTO_CHECKOUT_URL`, `CAKTO_PRODUCT_ID`, `CAKTO_WEBHOOK_SECRET`.
Na Cakto, crie o webhook para `SEU_SITE/api/cakto` com `purchase_approved`, `refund` e `chargeback`.
Eventos `cakto_unmatched`, `cakto_wrong_amount` e `cakto_paid_twice` em /admin/seguranca pedem conferência manual.
Trechos anteriores sobre chave Pix e comprovante não valem mais.

## Falta
Favoritos, notificações, histórico, certificados, última aula assistida,
Dashboard e gestão de alunos/aulas/configurações, filtros e relatórios, perfil, QR Code, landing completa (módulos, ferramentas, exemplos), rate limit próprio, CSP sem `unsafe-inline`, logs de login, backups e testes automatizados.

## Atenção
Aprove só após ver o dinheiro no extrato.



