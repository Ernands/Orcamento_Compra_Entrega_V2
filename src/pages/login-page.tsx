import { Building2, Eye, EyeOff, KeyRound, LoaderCircle, LogIn } from 'lucide-react';
import { type FormEvent, useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { EdgeFunctionError } from '../lib/edge-function';
import { useSession } from '../app/session-provider';
import { formatCpfInput, isValidCpf } from '../../supabase/functions/_shared/cpf';

function loginMessage(error: unknown): string {
  if (error instanceof EdgeFunctionError) {
    if (error.code === 'RATE_LIMITED') return 'Muitas tentativas. Aguarde alguns minutos.';
    if (error.code === 'ACCOUNT_INACTIVE')
      return 'Este acesso esta inativo. Fale com o administrador.';
    if (error.code === 'ACCOUNT_BLOCKED')
      return 'Este acesso esta bloqueado. Fale com o administrador.';
    if (error.code === 'INVALID_CREDENTIALS') return 'CPF ou senha invalidos.';
    if (error.code === 'UNAUTHORIZED' || error.code === 'ORIGIN_DENIED')
      return 'Nao foi possivel acessar a autenticacao deste ambiente. Verifique a configuracao com o administrador.';
    if (
      error.code === 'AUTH_UNAVAILABLE' ||
      error.code === 'EDGE_FUNCTION_UNAVAILABLE' ||
      (typeof error.status === 'number' && error.status >= 500)
    )
      return 'Servico de autenticacao temporariamente indisponivel. Tente novamente mais tarde.';
  }
  // Fail closed without pretending that a network/configuration error is a wrong password.
  return 'Nao foi possivel validar o acesso agora. Tente novamente ou contate o administrador.';
}

export function LoginPage() {
  const isDeployPreview =
    typeof window !== 'undefined' &&
    /^deploy-preview-[1-9][0-9]*--implanta-27\.netlify\.app$/i.test(window.location.hostname);
  const [cpf, setCpf] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { session, viewer, loading, login } = useSession();
  const navigate = useNavigate();

  useEffect(() => {
    document.title = 'Entrar | Implanta Lojas Mais BB';
    return () => {
      document.title = 'Implanta Lojas Mais BB';
    };
  }, []);

  if (!loading && session && viewer) {
    return <Navigate to={viewer.mustChangePassword ? '/alterar-senha' : '/dashboard'} replace />;
  }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);

    if (!isValidCpf(cpf) || !password) {
      setError('CPF ou senha invalidos.');
      return;
    }

    setSubmitting(true);
    try {
      await login(cpf, password);
      void navigate('/dashboard', { replace: true });
    } catch (loginError) {
      setError(loginMessage(loginError));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="login-page">
      <section className="login-brand" aria-label="Implanta Lojas Mais BB">
        <div className="login-brand__content">
          <span className="login-brand__mark">
            <Building2 size={30} />
          </span>
          <h1>Implanta<br />Lojas Mais BB</h1>
          <p>Implantação, Compra & Entrega</p>
        </div>
        <div className="login-brand__footer">
          <KeyRound size={18} />
          Acesso protegido por CPF e senha
        </div>
      </section>
      <section className="login-form-section">
        <form className="login-form" onSubmit={handleSubmit} noValidate>
          <header>
            <span>Acesso ao sistema</span>
            <h2>Bem-vindo</h2>
            <p>Informe suas credenciais para continuar.</p>
            {isDeployPreview && (
              <p role="note">
                Ambiente de homologacao (Supabase DEV): os acessos podem ser diferentes dos usados na producao.
              </p>
            )}
          </header>
          <label className="field">
            <span>CPF</span>
            <input
              inputMode="numeric"
              autoComplete="username"
              placeholder="000.000.000-00"
              value={cpf}
              onChange={(event) => setCpf(formatCpfInput(event.target.value))}
              maxLength={14}
              autoFocus
            />
          </label>
          <label className="field">
            <span>Senha</span>
            <span className="password-input">
              <input
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
              <button
                type="button"
                className="icon-button"
                onClick={() => setShowPassword((value) => !value)}
                aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </span>
          </label>
          {error && (
            <div className="form-error" role="alert">
              {error}
            </div>
          )}
          <button
            className="button button--primary button--full"
            type="submit"
            disabled={submitting}
          >
            {submitting ? <LoaderCircle className="spin" size={19} /> : <LogIn size={19} />}
            {submitting ? 'Entrando' : 'Entrar'}
          </button>
        </form>
      </section>
    </main>
  );
}
