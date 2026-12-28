import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, ShieldCheck, Loader2, AlertCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import PasswordInput from '../components/PasswordInput';

export default function RoleLoginPage({
  roleEndpoint,
  title,
  subtitle,
  identifierLabel = 'Email atau Username',
  identifierPlaceholder = 'Masukkan email...',
  accentClass = 'bg-blue-600 hover:bg-blue-700',
  badgeClass = 'bg-blue-50 text-blue-700 border-blue-200',
  redirectTo,
  registerTo,
  demoAccount,
  showBackHome = false,
}) {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(roleEndpoint, identifier, password);
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(err.response?.data?.message || 'Gagal masuk. Periksa kembali kredensial Anda.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col items-center justify-center p-4 space-y-6">
      <div className="text-center space-y-2.5">
        <img
          src="/logo-smktb.png"
          alt="Logo SMK Tunas Bangsa"
          className="w-20 h-20 mx-auto object-contain drop-shadow-sm"
        />
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 border border-blue-200 text-blue-700 text-xs font-semibold">
          <ShieldCheck className="w-4 h-4" />
          Sistem Informasi
        </div>
        <h2 className="text-3xl font-extrabold text-slate-900 tracking-tight">SMK Tunas Bangsa</h2>
      </div>

      <div className="w-full max-w-md bg-white rounded-2xl shadow-sm border border-slate-200 p-6 sm:p-8 space-y-6">
        {showBackHome && (
          <Link to="/" className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800">
            <ArrowLeft className="w-3.5 h-3.5" />
            Kembali ke Pilihan Portal
          </Link>
        )}

        <div className="space-y-1.5">
          <h1 className="text-2xl font-bold text-slate-900">{title}</h1>
          <p className="text-xs sm:text-sm text-slate-500">{subtitle}</p>
        </div>

        {error && (
          <div className="flex items-start gap-2.5 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs sm:text-sm">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">{identifierLabel}</label>
            <input
              type="text"
              required
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder={identifierPlaceholder}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs font-semibold text-slate-700">Password</label>
              <Link to="/lupa-password" className="text-xs font-medium text-blue-600 hover:underline">
                Lupa Password?
              </Link>
            </div>
            <PasswordInput
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className={`w-full py-3 px-4 rounded-xl text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-60 ${accentClass}`}
          >
            {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
            Masuk
          </button>
        </form>

        {registerTo && (
          <p className="text-center text-xs text-slate-500">
            Belum punya akun?{' '}
            <Link to={registerTo} className="text-blue-600 font-semibold hover:underline">
              Daftar Sekarang
            </Link>
          </p>
        )}
      </div>
    </div>
  );
}
