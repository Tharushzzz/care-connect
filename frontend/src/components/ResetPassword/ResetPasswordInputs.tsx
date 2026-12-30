import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Loader2 } from 'lucide-react';

const ResetPasswordInputs: React.FC = () => {
  const navigate = useNavigate();
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [loading, setLoading] = useState(false);

  const sendCode = async (event?: React.FormEvent) => {
    event?.preventDefault();
    setError('');
    setInfo('');
    setLoading(true);

    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(
          data.message ||
            (res.status >= 500
              ? 'The server is not ready yet. Wait a few seconds and try again.'
              : 'Could not send the reset code.')
        );
        return;
      }
      setStep('code');
      setInfo('We sent a 6-digit code to your email. It expires in 10 minutes.');
    } catch {
      setError('Could not reach the server.');
    } finally {
      setLoading(false);
    }
  };

  const resetPassword = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    setInfo('');

    if (otp.trim().length !== 6) {
      setError('Enter the 6-digit code from your email.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim(),
          otp: otp.trim(),
          password,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.message || 'Could not reset the password.');
        return;
      }
      navigate('/login', { state: { message: 'Password updated. Log in with your new password.' } });
    } catch {
      setError('Could not reach the server.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col justify-center w-full lg:max-w-lg space-y-6">
      <div>
        <Link
          to="/login"
          className="inline-flex items-center gap-2 text-sm font-medium text-[#475467] hover:text-[#0D182B] transition-colors"
        >
          <ArrowLeft className="w-4 h-4 text-[#475467]" />
          <span>Back to login</span>
        </Link>
      </div>

      <div className="space-y-1.5">
        <h1 className="text-4xl sm:text-5xl font-bold text-[#0D182B] tracking-tight">
          Reset Password
        </h1>
        <p className="text-sm sm:text-base text-[#475467]">
          {step === 'email'
            ? "Enter your email and we'll send you a one-time code."
            : `Enter the code sent to ${email} and choose a new password.`}
        </p>
      </div>

      {error ? (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl text-sm text-rose-700">{error}</div>
      ) : null}
      {info ? (
        <div className="p-4 bg-[#E2F1FF] border border-[#0686CD] rounded-xl text-sm text-[#0D182B]">{info}</div>
      ) : null}

      {step === 'email' ? (
        <form onSubmit={sendCode} className="space-y-5 pt-2">
          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-[#344054]">Email address</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter your email"
              className="w-full h-12 px-4 border border-[#D0D5DD] rounded-xl sm:rounded-2xl text-base text-[#101828] placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[#0686CD]/30 focus:border-[#0686CD] transition-all"
              required
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full h-12 bg-[#0686CD] hover:bg-[#0071A8] disabled:opacity-70 text-white font-semibold text-base rounded-xl sm:rounded-2xl shadow-sm transition-colors cursor-pointer flex items-center justify-center gap-2"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
            {loading ? 'Sending code...' : 'Send code'}
          </button>
        </form>
      ) : (
        <form onSubmit={resetPassword} className="space-y-5 pt-2">
          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-[#344054]">Email code</label>
            <input
              inputMode="numeric"
              autoComplete="one-time-code"
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="6-digit code"
              className="w-full h-12 px-4 border border-[#D0D5DD] rounded-xl sm:rounded-2xl text-base tracking-[0.3em] text-[#101828] placeholder:tracking-normal placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[#0686CD]/30 focus:border-[#0686CD] transition-all"
              required
            />
          </div>
          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-[#344054]">New password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 6 characters"
              className="w-full h-12 px-4 border border-[#D0D5DD] rounded-xl sm:rounded-2xl text-base text-[#101828] placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[#0686CD]/30 focus:border-[#0686CD] transition-all"
              required
            />
          </div>
          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-[#344054]">Confirm password</label>
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Repeat the new password"
              className="w-full h-12 px-4 border border-[#D0D5DD] rounded-xl sm:rounded-2xl text-base text-[#101828] placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[#0686CD]/30 focus:border-[#0686CD] transition-all"
              required
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full h-12 bg-[#0686CD] hover:bg-[#0071A8] disabled:opacity-70 text-white font-semibold text-base rounded-xl sm:rounded-2xl shadow-sm transition-colors cursor-pointer flex items-center justify-center gap-2"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
            {loading ? 'Updating...' : 'Reset password'}
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={() => sendCode()}
            className="w-full text-sm font-semibold text-[#0686CD] hover:underline cursor-pointer"
          >
            Resend code
          </button>
        </form>
      )}
    </div>
  );
};

export default ResetPasswordInputs;
