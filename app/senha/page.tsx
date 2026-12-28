import { newPassword } from '../actions';
export default function Page() {
  return <main><form action={newPassword} className="card"><h2>Nova senha (10+ caracteres)</h2><input name="password" type="password" minLength={10} required /><button>Salvar</button></form></main>;
}
