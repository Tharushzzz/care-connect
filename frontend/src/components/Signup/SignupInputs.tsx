import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { ArrowLeft, Eye, EyeOff, Heart, User, AlertCircle, Loader2 } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';

interface SignupInputsProps {
  role?: 'family' | 'caregiver';
  onRoleChange?: (role: 'family' | 'caregiver') => void;
}

const SignupInputs: React.FC<SignupInputsProps> = ({ role: controlledRole, onRoleChange }) => {
  const location = useLocation();
  const initialRole = location.state?.role || 'family';
  const [internalRole, setInternalRole] = useState<'family' | 'caregiver'>(initialRole);
  
  const role = controlledRole ?? internalRole;
  const setRole = (newRole: 'family' | 'caregiver') => {
    setInternalRole(newRole);
    onRoleChange?.(newRole);
  };
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  // Form fields
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [title, setTitle] = useState('');
  const [experience, setExperience] = useState('');
  const [hourlyRate, setHourlyRate] = useState('');
  const [bio, setBio] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const navigate = useNavigate();
  const { signup, loading } = useAuth();

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    const payload = {
      firstName,
      lastName,
      email,
      phone: phone.trim() || undefined,
      password,
      role,
      title: role === 'caregiver' ? title : undefined,
      experience: role === 'caregiver' ? experience : undefined,
      hourlyRate: role === 'caregiver' ? hourlyRate : undefined,
      bio: role === 'caregiver' ? bio : undefined,
    };

    const result = await signup(payload);

    if (result.success && result.user) {
      const redirectTarget = (location.state as any)?.redirect || (location.state as any)?.from?.pathname;
      if (result.user.role === 'caregiver') {
        navigate('/caregiver');
      } else if (redirectTarget && !redirectTarget.startsWith('/admin') && !redirectTarget.startsWith('/caregiver')) {
        navigate(redirectTarget);
      } else {
        navigate('/');
      }
    } else {
      setError(result.error || 'Registration failed. Please try again.');
    }
  };

  return (
    <div className="flex flex-col justify-center w-full lg:max-w-lg space-y-6">
      {/* Back button */}
      <div>
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-sm font-medium text-[#475467] hover:text-[#0D182B] transition-colors"
        >
          <ArrowLeft className="w-4 h-4 text-[#475467]" />
          <span>Back to Home</span>
        </Link>
      </div>

      {/* Heading */}
      <div className="space-y-1.5">
        <h1 className="text-4xl sm:text-5xl font-bold text-[#0D182B] tracking-tight">
          Create an account
        </h1>
        <p className="text-sm sm:text-base text-[#475467]">
          Already have an account?{' '}
          <Link to="/login" state={location.state} className="text-[#0686CD] hover:underline font-semibold">
            Sign in instead
          </Link>
        </p>
      </div>

      {/* Error Alert */}
      {error && (
        <div className="flex items-start gap-3 p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 animate-in fade-in duration-200">
          <AlertCircle className="w-5 h-5 text-rose-500 shrink-0 mt-0.5" />
          <div className="text-sm font-medium">{error}</div>
        </div>
      )}

      {/* Role Toggle Buttons */}
      <div className="space-y-2 pt-2">
        <label className="block text-sm font-medium text-[#344054]">
          I am looking to...
        </label>
        <div className="flex gap-4">
          <button
            type="button"
            onClick={() => setRole('family')}
            className={`flex-1 flex items-center justify-center py-2.5 px-4 text-sm font-medium rounded-xl border transition-all cursor-pointer ${
              role === 'family' 
                ? 'border-[#0686CD] text-[#0686CD] bg-[#F0F9FF]' 
                : 'border-[#D0D5DD] text-[#344054] hover:bg-gray-50'
            }`}
          >
            <Heart className="w-4 h-4 mr-2" />
            Hire Care
          </button>
          <button
            type="button"
            onClick={() => setRole('caregiver')}
            className={`flex-1 flex items-center justify-center py-2.5 px-4 text-sm font-medium rounded-xl border transition-all cursor-pointer ${
              role === 'caregiver' 
                ? 'border-[#0686CD] text-[#0686CD] bg-[#F0F9FF]' 
                : 'border-[#D0D5DD] text-[#344054] hover:bg-gray-50'
            }`}
          >
            <User className="w-4 h-4 mr-2" />
            Find Work
          </button>
        </div>
      </div>

      {/* Form Fields */}
      <form onSubmit={handleSignup} className="space-y-4 pt-2">
        {/* Name fields */}
        <div className="flex gap-4">
          <div className="space-y-1.5 flex-1">
            <label className="block text-sm font-medium text-[#344054]">
              First name
            </label>
            <input
              type="text"
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              className="w-full h-11 px-4 border border-[#D0D5DD] rounded-xl text-sm text-[#101828] placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[#0686CD]/30 focus:border-[#0686CD] transition-all"
              required
            />
          </div>
          <div className="space-y-1.5 flex-1">
            <label className="block text-sm font-medium text-[#344054]">
              Last name
            </label>
            <input
              type="text"
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              className="w-full h-11 px-4 border border-[#D0D5DD] rounded-xl text-sm text-[#101828] placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[#0686CD]/30 focus:border-[#0686CD] transition-all"
              required
            />
          </div>
        </div>

        {/* Email */}
        <div className="space-y-1.5">
          <label className="block text-sm font-medium text-[#344054]">
            Email address
          </label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="e.g. name@example.com"
            className="w-full h-11 px-4 border border-[#D0D5DD] rounded-xl text-sm text-[#101828] placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[#0686CD]/30 focus:border-[#0686CD] transition-all"
            required
          />
        </div>

        {/* Phone number */}
        <div className="space-y-1.5">
          <label className="block text-sm font-medium text-[#344054]">
            Phone number
          </label>
          <input
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="e.g. 071 234 5678"
            className="w-full h-11 px-4 border border-[#D0D5DD] rounded-xl text-sm text-[#101828] placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[#0686CD]/30 focus:border-[#0686CD] transition-all"
            required
          />
        </div>

        {/* Conditional Caregiver Fields */}
        {role === 'caregiver' && (
          <div className="space-y-4 pt-2">
            <div>
              <h3 className="text-sm font-bold text-[#344054]">Caregiver Profile Details</h3>
            </div>
            
            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-[#344054]">
                Professional Title
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Registered Nurse (RN)"
                className="w-full h-11 px-4 border border-[#D0D5DD] rounded-xl text-sm text-[#101828] placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[#0686CD]/30 focus:border-[#0686CD] transition-all"
                required={role === 'caregiver'}
              />
            </div>

            <div className="flex gap-4">
              <div className="space-y-1.5 flex-1">
                <label className="block text-sm font-medium text-[#344054]">
                  Years of Experience
                </label>
                <input
                  type="number"
                  value={experience}
                  onChange={(e) => setExperience(e.target.value)}
                  className="w-full h-11 px-4 border border-[#D0D5DD] rounded-xl text-sm text-[#101828] placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[#0686CD]/30 focus:border-[#0686CD] transition-all"
                  required={role === 'caregiver'}
                />
              </div>
              <div className="space-y-1.5 flex-1">
                <label className="block text-sm font-medium text-[#344054]">
                  Hourly Rate (LKR)
                </label>
                <input
                  type="number"
                  value={hourlyRate}
                  onChange={(e) => setHourlyRate(e.target.value)}
                  className="w-full h-11 px-4 border border-[#D0D5DD] rounded-xl text-sm text-[#101828] placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[#0686CD]/30 focus:border-[#0686CD] transition-all"
                  required={role === 'caregiver'}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-[#344054]">
                Professional Bio
              </label>
              <textarea
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Briefly describe your experience and specialties..."
                className="w-full min-h-[100px] p-4 border border-[#D0D5DD] rounded-xl text-sm text-[#101828] placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[#0686CD]/30 focus:border-[#0686CD] transition-all resize-y"
                required={role === 'caregiver'}
              />
            </div>
          </div>
        )}

        {/* Password */}
        <div className="space-y-1.5 pt-2">
          <label className="block text-sm font-medium text-[#344054]">
            Password
          </label>
          <div className="relative flex items-center">
            <input
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full h-11 pl-4 pr-11 border border-[#D0D5DD] rounded-xl text-sm text-[#101828] placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[#0686CD]/30 focus:border-[#0686CD] transition-all"
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3.5 text-gray-500 hover:text-gray-700 cursor-pointer focus:outline-none"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? (
                <EyeOff className="w-4 h-4 text-[#667085]" />
              ) : (
                <Eye className="w-4 h-4 text-[#667085]" />
              )}
            </button>
          </div>
        </div>

        {/* Confirm Password */}
        <div className="space-y-1.5">
          <label className="block text-sm font-medium text-[#344054]">
            Confirm Password
          </label>
          <input
            type={showPassword ? 'text' : 'password'}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            className="w-full h-11 px-4 border border-[#D0D5DD] rounded-xl text-sm text-[#101828] placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[#0686CD]/30 focus:border-[#0686CD] transition-all"
            required
          />
        </div>

        {/* Submit Button */}
        <button
          type="submit"
          disabled={loading}
          className="w-full h-11 mt-6 bg-[#0686CD] hover:bg-[#0071A8] disabled:bg-[#0686CD]/70 text-white font-semibold text-sm rounded-xl shadow-sm transition-colors cursor-pointer disabled:cursor-not-allowed flex items-center justify-center gap-2"
        >
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Creating account...</span>
            </>
          ) : (
            <span>Create Account</span>
          )}
        </button>

        {/* Terms text */}
        <div className="pt-3 text-center">
          <p className="text-[13px] text-[#667085]">
            By clicking "Create Account", you agree to our{' '}
            <Link to="/terms" className="text-[#0686CD] hover:underline">Terms of Service</Link>
            {' '}and{' '}
            <Link to="/privacy" className="text-[#0686CD] hover:underline">Privacy Policy</Link>.
          </p>
        </div>
      </form>
    </div>
  );
};

export default SignupInputs;
