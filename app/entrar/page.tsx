import { signIn, signUp, recover } from '../actions';
import { Toast } from '@/components/ui';
export default async function Page({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams;
  const email = <input name="email" type="email" placeholder="E-mail" aria-label="E-mail" autoComplete="email" required />;
  const pass = <input name="password" type="password" placeholder="Senha" aria-label="Senha" required />;
  return <main className="auth"><Toast m={m} />
    <form action={signIn} className="card"><h2>Entrar</h2>{email}{pass}<button>Entrar</button></form>
    <form action={signUp} className="card"><h2>Criar conta (senha com 10+ caracteres)</h2><input name="name" placeholder="Nome" aria-label="Nome" required />{email}{pass}<button>Cadastrar</button></form>
    <form action={recover} className="card"><h2>Esqueci a senha</h2>{email}<button>Enviar link</button></form>
  </main>;
}
