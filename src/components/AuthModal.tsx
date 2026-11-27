import { LogOut, Shield, UserCheck, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api } from '../lib/api.ts';
import type { User } from '../shared/types.ts';

interface AuthModalProps {
  open: boolean;
  user: User | null;
  initialMode?: 'login' | 'register' | 'admin';
  onClose: () => void;
  onAuthenticated: (user: User, token: string) => void;
  onSignOut: () => void;
  onOpenAdminDashboard?: () => void;
}

export function AuthModal({
  open,
  user,
  initialMode = 'login',
  onClose,
  onAuthenticated,
  onSignOut,
  onOpenAdminDashboard,
}: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'register' | 'admin'>(initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passcode, setPasscode] = useState('');
  const [adminStatus, setAdminStatus] = useState<{
    configured: boolean;
    usesEnvPasscode: boolean;
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setMode(initialMode);
      setError(null);
      setPassword('');
      setPasscode('');
    }
  }, [open, initialMode]);

  useEffect(() => {
    if (open) {
      api
        .getAdminStatus()
        .then(setAdminStatus)
        .catch(() => setAdminStatus({ configured: true, usesEnvPasscode: false }));
    }
  }, [open, mode]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (mode === 'register') {
        const res = await api.register({ name: name.trim(), email: email.trim(), password });
        onAuthenticated(res.user, res.token);
        onClose();
      } else if (mode === 'login') {
        const res = await api.login({ email: email.trim(), password });
        onAuthenticated(res.user, res.token);
        onClose();
      } else if (mode === 'admin') {
        if (adminStatus && !adminStatus.configured && !adminStatus.usesEnvPasscode) {
          try {
            const res = await api.setupAdmin({
              name: name.trim(),
              email: email.trim(),
              password,
            });
            onAuthenticated(res.user, res.token);
            onClose();
          } catch (setupErr) {
            const freshStatus = await api.getAdminStatus().catch(() => ({
              configured: true,
              usesEnvPasscode: false,
            }));
            setAdminStatus(freshStatus);
            if (freshStatus.configured && !freshStatus.usesEnvPasscode) {
              const loginRes = await api.adminLogin({ email: email.trim(), password });
              onAuthenticated(loginRes.user, loginRes.token);
              onClose();
              return;
            }
            throw setupErr;
          }
        } else if (adminStatus?.usesEnvPasscode) {
          const res = await api.adminLogin({ passcode });
          onAuthenticated(res.user, res.token);
          onClose();
        } else {
          const res = await api.adminLogin({ email: email.trim(), password });
          onAuthenticated(res.user, res.token);
          onClose();
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Account Authentication"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-md rounded-lg border border-[#E5E2DC] bg-[#FAF9F6] p-6 shadow-2xl sm:p-8"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close account modal"
          className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-md text-[#6B6963] hover:bg-[#F2EFE9] hover:text-[#141413] cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>

        {user ? (
          <div>
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#141413] text-[#FAF9F6]">
                <UserCheck className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <p className="text-xs font-medium uppercase tracking-wider text-[#6B6963]">
                  {user.role === 'admin' ? 'Administrator Session' : 'Client Account'}
                </p>
                <h2 className="font-serif text-2xl font-medium text-[#141413]">{user.name}</h2>
              </div>
            </div>

            <div className="mt-6 rounded-md border border-[#E5E2DC] bg-white p-4 text-sm">
              <div className="flex justify-between py-1">
                <span className="text-[#6B6963]">Email</span>
                <span className="font-medium text-[#141413]">{user.email}</span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-[#6B6963]">Role</span>
                <span className="font-medium capitalize text-[#141413]">{user.role}</span>
              </div>
            </div>

            <div className="mt-6 space-y-2.5">
              {user.role === 'admin' && onOpenAdminDashboard && (
                <button
                  type="button"
                  onClick={() => {
                    onOpenAdminDashboard();
                    onClose();
                  }}
                  className="flex w-full items-center justify-center gap-2 rounded-md bg-[#141413] px-4 py-2.5 text-sm font-medium text-[#FAF9F6] hover:bg-[#2C2A27] cursor-pointer"
                >
                  <Shield className="h-4 w-4" aria-hidden="true" />
                  <span>Open Admin Console</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  onSignOut();
                  onClose();
                }}
                className="flex w-full items-center justify-center gap-2 rounded-md border border-[#DED9CE] bg-white px-4 py-2.5 text-sm font-medium text-[#141413] hover:border-[#141413] cursor-pointer"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        ) : (
          <div>
            {/* Mode Switcher */}
            <div className="flex gap-1 rounded-lg bg-[#EFECE4] p-1">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError(null);
                }}
                className={`flex-1 rounded-md py-2 text-xs font-medium transition-colors cursor-pointer ${
                  mode === 'login' ? 'bg-white text-[#141413] shadow-xs' : 'text-[#6B6963]'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError(null);
                }}
                className={`flex-1 rounded-md py-2 text-xs font-medium transition-colors cursor-pointer ${
                  mode === 'register' ? 'bg-white text-[#141413] shadow-xs' : 'text-[#6B6963]'
                }`}
              >
                Register
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('admin');
                  setError(null);
                }}
                className={`flex-1 rounded-md py-2 text-xs font-medium transition-colors cursor-pointer ${
                  mode === 'admin' ? 'bg-white text-[#141413] shadow-xs' : 'text-[#6B6963]'
                }`}
              >
                Admin
              </button>
            </div>

            <div className="mt-6">
              <h2 className="font-serif text-2xl font-medium text-[#141413]">
                {mode === 'login' && 'Welcome Back'}
                {mode === 'register' && 'Create Client Account'}
                {mode === 'admin' &&
                  (adminStatus && !adminStatus.configured && !adminStatus.usesEnvPasscode
                    ? 'Initialize Store Administrator'
                    : 'Administrator Sign In')}
              </h2>
              <p className="mt-1 text-xs text-[#6B6963]">
                {mode === 'login' && 'Access your saved wishlist and order history.'}
                {mode === 'register' && 'Register to track orders and save editions across sessions.'}
                {mode === 'admin' &&
                  (adminStatus && !adminStatus.configured && !adminStatus.usesEnvPasscode
                    ? 'Set up the primary store administrator credentials to unlock inventory & order management.'
                    : 'Sign in with your administrator credentials.')}
              </p>
            </div>

            {error && (
              <div
                role="alert"
                className="mt-4 rounded-md border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-xs text-[#991B1B]"
              >
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              {mode === 'admin' && adminStatus?.usesEnvPasscode ? (
                <div>
                  <label className="block text-xs font-medium text-[#44403C]">
                    Administrator Passcode
                  </label>
                  <input
                    type="password"
                    required
                    value={passcode}
                    onChange={(e) => setPasscode(e.target.value)}
                    placeholder="Enter server passcode"
                    className="mt-1.5 w-full rounded-md border border-[#DED9CE] bg-white px-3.5 py-2.5 text-sm focus:border-[#141413] focus:outline-none"
                  />
                </div>
              ) : (
                <>
                  {(mode === 'register' ||
                    (mode === 'admin' && adminStatus && !adminStatus.configured)) && (
                    <div>
                      <label className="block text-xs font-medium text-[#44403C]">Full Name</label>
                      <input
                        type="text"
                        required
                        minLength={2}
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder={mode === 'admin' ? 'Atelier Director' : 'Clara Lindqvist'}
                        className="mt-1.5 w-full rounded-md border border-[#DED9CE] bg-white px-3.5 py-2.5 text-sm focus:border-[#141413] focus:outline-none"
                      />
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-medium text-[#44403C]">
                      Email Address
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder={mode === 'admin' ? 'admin@seraphim.atelier' : 'clara@studio.com'}
                      className="mt-1.5 w-full rounded-md border border-[#DED9CE] bg-white px-3.5 py-2.5 text-sm focus:border-[#141413] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#44403C]">Password</label>
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Minimum 8 characters"
                      className="mt-1.5 w-full rounded-md border border-[#DED9CE] bg-white px-3.5 py-2.5 text-sm focus:border-[#141413] focus:outline-none"
                    />
                  </div>
                </>
              )}

              <button
                type="submit"
                disabled={loading}
                className="flex w-full items-center justify-center gap-2 rounded-md bg-[#141413] px-4 py-2.5 text-sm font-medium text-[#FAF9F6] hover:bg-[#2C2A27] disabled:opacity-60 cursor-pointer"
              >
                {mode === 'admin' && <Shield className="h-4 w-4" aria-hidden="true" />}
                <span>
                  {loading
                    ? 'Verifying...'
                    : mode === 'register'
                      ? 'Create Account'
                      : mode === 'login'
                        ? 'Sign In'
                        : adminStatus && !adminStatus.configured && !adminStatus.usesEnvPasscode
                          ? 'Claim & Initialize Admin'
                          : 'Sign In to Admin Console'}
                </span>
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
