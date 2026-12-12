'use client';

import React, { useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Eye, EyeOff, Building2, Sparkles, ArrowRight, ArrowLeft, CheckCircle2, ShieldCheck } from 'lucide-react';
import { useWorkspaceStore } from '@/stores/workspaceStore';

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialMode = searchParams.get('mode') === 'signup' ? 'signup' : 'login';

  const { loginWithCredentials, createOrgAndUser } = useWorkspaceStore();

  const [mode, setMode] = useState<'login' | 'signup'>(initialMode);
  const [signupStep, setSignupStep] = useState<1 | 2>(1);

  // Form Fields
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [signupEmail, setSignupEmail] = useState('');
  const [emailOrUser, setEmailOrUser] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Organisation Creation (Step 2 of Signup)
  const [orgName, setOrgName] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [industry, setIndustry] = useState('Technology & SaaS');

  // Feedback / Error
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    const userClean = emailOrUser.trim().toLowerCase();
    const passClean = password.trim();

    const result = await loginWithCredentials(userClean, passClean);
    if (result.success) {
      router.push('/dashboard');
    } else {
      setLoading(false);
      setError(result.error || 'Invalid username/email or password.');
    }
  };

  const handleSignupStep1 = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!name.trim()) {
      setError('Please enter your full name');
      return;
    }
    const cleanUsername = username.trim().toLowerCase();
    if (!/^[a-z0-9_.-]{3,32}$/.test(cleanUsername)) {
      setError('Username must be 3-32 characters (letters, numbers, ".", "_", or "-")');
      return;
    }
    if (!signupEmail.trim() || !signupEmail.includes('@')) {
      setError('Please enter a valid email address');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters long');
      return;
    }

    // Move to step 2: Create an Organisation
    setSignupStep(2);
  };

  const handleSignupComplete = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!orgName.trim()) {
      setError('Please enter an organization name');
      return;
    }
    if (!businessName.trim()) {
      setError('Please enter a business workspace name');
      return;
    }

    setLoading(true);
    const result = await createOrgAndUser(
      name.trim(),
      username.trim().toLowerCase(),
      signupEmail.trim().toLowerCase(),
      orgName.trim(),
      businessName.trim(),
      industry,
      password
    );
    if (result.success) {
      router.push('/dashboard');
    } else {
      setLoading(false);
      setError(result.error || 'Failed to create organization workspace.');
    }
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center p-4 md:p-8 bg-[#f5f6f8]">
      {/* Outer Card Container */}
      <div className="w-full max-w-5xl bg-white rounded-[2rem] shadow-2xl border border-slate-100 flex flex-col lg:flex-row overflow-hidden min-h-[640px]">
        {/* Left Side: Auth Form */}
        <div className="w-full lg:w-1/2 p-8 sm:p-12 lg:p-16 flex flex-col justify-between">
          <div>
            {/* Logo / Brand Header */}
            <div className="flex items-center gap-2 mb-8">
              <div className="w-8 h-8 rounded-lg bg-neutral-900 flex items-center justify-center text-white font-bold text-sm shadow-sm">
                S
              </div>
              <span className="font-heading font-extrabold text-lg text-neutral-900 tracking-tight">
                Synergy<span className="text-blue-600 ml-0.5">OS</span>
              </span>
            </div>

            {/* LOGIN MODE */}
            {mode === 'login' && (
              <div>
                <h1 className="text-3xl font-heading font-bold text-neutral-900 mb-2">
                  Welcome back
                </h1>
                <p className="text-sm text-slate-500 mb-6">
                  Sign in to access your autonomous AI marketing workforce
                </p>

                {error && (
                  <div className="mb-5 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium animate-fade-in">
                    {error}
                  </div>
                )}

                <form onSubmit={handleLoginSubmit} className="space-y-4">
                  <div>
                    <input
                      type="text"
                      required
                      value={emailOrUser}
                      onChange={(e) => setEmailOrUser(e.target.value)}
                      placeholder="Username or Email"
                      className="w-full px-4 py-3.5 bg-white border border-slate-200 rounded-xl text-sm text-neutral-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-neutral-900 focus:border-transparent transition-all shadow-sm"
                    />
                  </div>

                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Password"
                      className="w-full px-4 py-3.5 bg-white border border-slate-200 rounded-xl text-sm text-neutral-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-neutral-900 focus:border-transparent transition-all shadow-sm pr-11"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-3.5 px-4 bg-[#8d6268] hover:bg-[#7b5157] text-white font-semibold rounded-xl text-sm transition-all shadow-md hover:shadow-lg disabled:opacity-60 cursor-pointer mt-2"
                  >
                    {loading ? 'Signing in...' : 'Sign in'}
                  </button>
                </form>

                <div className="mt-5 text-center">
                  <span className="text-xs text-slate-500">
                    Don&apos;t have an account?{' '}
                    <button
                      type="button"
                      onClick={() => {
                        setMode('signup');
                        setSignupStep(1);
                        setError(null);
                      }}
                      className="font-bold text-[#8d6268] hover:underline"
                    >
                      Create account
                    </button>
                  </span>
                </div>
              </div>
            )}

            {/* SIGN UP MODE - STEP 1 */}
            {mode === 'signup' && signupStep === 1 && (
              <div>
                <h1 className="text-3xl font-heading font-bold text-neutral-900 mb-2">
                  Create account
                </h1>
                <p className="text-sm text-slate-500 mb-6">
                  Let&apos;s get started with your 30 days trial
                </p>

                {error && (
                  <div className="mb-5 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium animate-fade-in">
                    {error}
                  </div>
                )}

                <form onSubmit={handleSignupStep1} className="space-y-4">
                  <div>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Full Name"
                      className="w-full px-4 py-3.5 bg-white border border-slate-200 rounded-xl text-sm text-neutral-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-neutral-900 focus:border-transparent transition-all shadow-sm"
                    />
                  </div>

                  <div>
                    <input
                      type="text"
                      required
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="Username"
                      className="w-full px-4 py-3.5 bg-white border border-slate-200 rounded-xl text-sm text-neutral-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-neutral-900 focus:border-transparent transition-all shadow-sm"
                    />
                  </div>

                  <div>
                    <input
                      type="email"
                      required
                      value={signupEmail}
                      onChange={(e) => setSignupEmail(e.target.value)}
                      placeholder="Work Email"
                      className="w-full px-4 py-3.5 bg-white border border-slate-200 rounded-xl text-sm text-neutral-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-neutral-900 focus:border-transparent transition-all shadow-sm"
                    />
                  </div>

                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Password"
                      className="w-full px-4 py-3.5 bg-white border border-slate-200 rounded-xl text-sm text-neutral-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-neutral-900 focus:border-transparent transition-all shadow-sm pr-11"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>

                  <button
                    type="submit"
                    className="w-full py-3.5 px-4 bg-[#8d6268] hover:bg-[#7b5157] text-white font-semibold rounded-xl text-sm transition-all shadow-md hover:shadow-lg cursor-pointer mt-2"
                  >
                    Create account
                  </button>
                </form>

                <div className="mt-5 text-center">
                  <span className="text-xs text-slate-500">
                    Don&apos;t have an account?{' '}
                    <button
                      type="button"
                      onClick={() => {
                        setMode('login');
                        setError(null);
                      }}
                      className="font-bold text-[#8d6268] hover:underline"
                    >
                      Login
                    </button>
                  </span>
                </div>
              </div>
            )}

            {/* SIGN UP MODE - STEP 2: CREATE ORGANISATION */}
            {mode === 'signup' && signupStep === 2 && (
              <div className="animate-page-enter">
                <button
                  type="button"
                  onClick={() => setSignupStep(1)}
                  className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-900 mb-4 transition-colors"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Back to credentials
                </button>

                <div className="flex items-center gap-2 mb-2">
                  <span className="px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 text-[10px] font-bold uppercase tracking-wider">
                    Step 2 of 2
                  </span>
                  <span className="text-xs text-slate-400">Account Ready</span>
                </div>

                <h1 className="text-2xl font-heading font-bold text-neutral-900 mb-1">
                  Create your Organisation
                </h1>
                <p className="text-xs text-slate-500 mb-6">
                  Set up your multi-tenant workspace to orchestrate your marketing workforce
                </p>

                {error && (
                  <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium animate-fade-in">
                    {error}
                  </div>
                )}

                <form onSubmit={handleSignupComplete} className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Organization Name
                    </label>
                    <input
                      type="text"
                      required
                      value={orgName}
                      onChange={(e) => setOrgName(e.target.value)}
                      placeholder="e.g. CrossTech, Zenith Group"
                      className="w-full px-4 py-3 bg-white border border-slate-200 rounded-xl text-sm text-neutral-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-neutral-900 focus:border-transparent transition-all shadow-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Primary Business Name
                    </label>
                    <input
                      type="text"
                      required
                      value={businessName}
                      onChange={(e) => setBusinessName(e.target.value)}
                      placeholder="e.g. DTC Streetwear, B2B SaaS"
                      className="w-full px-4 py-3 bg-white border border-slate-200 rounded-xl text-sm text-neutral-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-neutral-900 focus:border-transparent transition-all shadow-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Industry
                    </label>
                    <select
                      value={industry}
                      onChange={(e) => setIndustry(e.target.value)}
                      className="w-full px-4 py-3 bg-white border border-slate-200 rounded-xl text-sm text-neutral-900 focus:outline-none focus:ring-2 focus:ring-neutral-900 focus:border-transparent transition-all shadow-sm"
                    >
                      <option value="Technology & SaaS">Technology & SaaS</option>
                      <option value="E-Commerce & Retail">E-Commerce & Retail</option>
                      <option value="Fashion & Apparel">Fashion & Apparel</option>
                      <option value="Hospitality & Dining">Hospitality & Dining</option>
                      <option value="Agency & Professional Services">Agency & Professional Services</option>
                      <option value="Healthcare & Wellness">Healthcare & Wellness</option>
                    </select>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-3.5 px-4 bg-[#8d6268] hover:bg-[#7b5157] text-white font-semibold rounded-xl text-sm transition-all shadow-md hover:shadow-lg disabled:opacity-60 cursor-pointer flex items-center justify-center gap-2 mt-2"
                  >
                    <span>{loading ? 'Launching Workspace...' : 'Launch Workspace'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </form>
              </div>
            )}
          </div>
        </div>

        {/* Right Side: Uploaded Auth Illustration Card */}
        <div className="w-full lg:w-1/2 p-4 lg:p-6 bg-slate-50 flex items-center justify-center">
          <div className="w-full h-full min-h-[460px] rounded-[1.75rem] bg-white border border-slate-100 shadow-lg flex flex-col justify-between p-6 select-none overflow-hidden">
            <div className="flex justify-between items-center">
              <span className="px-3 py-1 rounded-full bg-slate-900 text-[11px] font-bold tracking-wide uppercase text-white">
                Synergy Platform
              </span>
              <div className="w-8 h-8 rounded-full bg-purple-50 border border-purple-100 flex items-center justify-center">
                <Sparkles className="w-4 h-4 text-purple-600" />
              </div>
            </div>

            <div className="flex-1 flex items-center justify-center py-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/auth-illustration.jpg"
                alt="Synergy OS Authentication & Workspace Access"
                className="w-full max-w-[360px] h-auto object-contain"
              />
            </div>

            <div className="space-y-1.5 pt-2 border-t border-slate-100">
              <h2 className="font-heading font-extrabold text-xl lg:text-2xl leading-tight text-neutral-900">
                One workspace. Entire AI marketing workforce.
              </h2>
              <p className="text-xs text-slate-500 font-medium leading-relaxed">
                Strategists, copywriters, visual designers, and QA agents isolated cleanly per workspace.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#f5f6f8] text-slate-400 text-sm">
          Loading...
        </div>
      }
    >
      <LoginContent />
    </Suspense>
  );
}
