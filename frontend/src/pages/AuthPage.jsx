import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Shield, Mail, Lock, User, Loader2, AlertCircle,
  Eye, EyeOff, CheckCircle, Terminal, Cpu, Wifi, ArrowRight
} from 'lucide-react';
import { authLogin, authRegister } from '../services/api';
import { useAuth } from '../context/AuthContext';
import toast from 'react-hot-toast';

const isValidEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

const getPasswordStrength = (password) => {
  if (password.length < 6)  return { level: 0, label: 'Too short',  color: '#ef4444', width: '15%' };
  if (password.length < 8)  return { level: 1, label: 'Weak',       color: '#f97316', width: '30%' };
  const hasUpper   = /[A-Z]/.test(password);
  const hasNumber  = /\d/.test(password);
  const hasSpecial = /[^a-zA-Z0-9]/.test(password);
  const score      = [hasUpper, hasNumber, hasSpecial].filter(Boolean).length;
  if (score === 3) return { level: 4, label: 'Strong',  color: '#10b981', width: '100%' };
  if (score === 2) return { level: 3, label: 'Good',    color: '#84cc16', width: '72%' };
  return              { level: 2, label: 'Fair',    color: '#f59e0b', width: '50%' };
};

// Animated background grid dots
function GridBackground() {
  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none">
      {/* Grid */}
      <div
        className="absolute inset-0 opacity-[0.035]"
        style={{
          backgroundImage: 'linear-gradient(#00d4ff 1px, transparent 1px), linear-gradient(90deg, #00d4ff 1px, transparent 1px)',
          backgroundSize: '48px 48px',
        }}
      />
      {/* Animated orbs */}
      <div className="absolute top-1/4 -left-32 w-[480px] h-[480px] rounded-full"
        style={{ background: 'radial-gradient(circle, rgba(0,212,255,0.07) 0%, transparent 70%)', filter: 'blur(40px)',
          animation: 'orbFloat 14s ease-in-out infinite' }} />
      <div className="absolute bottom-1/4 -right-32 w-[480px] h-[480px] rounded-full"
        style={{ background: 'radial-gradient(circle, rgba(124,58,237,0.07) 0%, transparent 70%)', filter: 'blur(40px)',
          animation: 'orbFloat 18s ease-in-out infinite reverse' }} />
      {/* Corner accent lines */}
      <div className="absolute top-0 left-0 w-32 h-px bg-gradient-to-r from-cyber-accent/60 to-transparent" />
      <div className="absolute top-0 left-0 w-px h-32 bg-gradient-to-b from-cyber-accent/60 to-transparent" />
      <div className="absolute bottom-0 right-0 w-32 h-px bg-gradient-to-l from-cyber-accent2/60 to-transparent" />
      <div className="absolute bottom-0 right-0 w-px h-32 bg-gradient-to-t from-cyber-accent2/60 to-transparent" />
    </div>
  );
}

// Typing status bar
function StatusBar() {
  const [tick, setTick] = useState(0);
  const items = ['ENCRYPTING CHANNEL', 'TLS 1.3 ACTIVE', 'AI ENGINE READY', 'MONITORING ON'];
  useEffect(() => {
    const t = setInterval(() => setTick(n => (n + 1) % items.length), 2500);
    return () => clearInterval(t);
  }, []);
  return (
    <div className="flex items-center justify-between mb-8 px-4 py-2 rounded-lg bg-cyber-surface/60 border border-cyber-border font-mono text-[10px] text-cyber-muted">
      <div className="flex items-center gap-2">
        <Wifi className="w-3 h-3 text-emerald-400" />
        <span className="text-emerald-400">SECURE CONNECTION</span>
      </div>
      <AnimatePresence mode="wait">
        <motion.span
          key={tick}
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.25 }}
          className="tracking-widest"
        >
          {items[tick]}
        </motion.span>
      </AnimatePresence>
      <div className="flex gap-1">
        {[0,1,2].map(i => (
          <span key={i} className="w-1 h-1 rounded-full bg-cyber-accent/60"
            style={{ animation: `blink 1.4s ${i * 0.2}s infinite` }} />
        ))}
      </div>
    </div>
  );
}

// Input field with floating label
function CyberInput({ label, icon: Icon, type = 'text', value, onChange, error, disabled, rightEl, placeholder }) {
  const [focused, setFocused] = useState(false);
  return (
    <div>
      <div className={`
        relative rounded-xl overflow-hidden transition-all duration-200
        cyber-input
        ${focused ? 'border-cyber-accent shadow-[0_0_0_3px_rgba(0,212,255,0.08),0_0_12px_rgba(0,212,255,0.12)]' : ''}
        ${error ? 'border-red-500/70 shadow-[0_0_0_3px_rgba(239,68,68,0.06)]' : ''}
      `}>
        {/* Label */}
        <div className="absolute left-11 top-2 z-10 pointer-events-none">
          <span className={`font-mono text-[9px] tracking-widest transition-colors ${
            error ? 'text-red-400' : focused ? 'text-cyber-accent' : 'text-cyber-muted/70'
          }`}>
            {label}
          </span>
        </div>
        <Icon className={`absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 transition-colors ${
          focused ? 'text-cyber-accent' : error ? 'text-red-400' : 'text-cyber-muted'
        }`} />
        <input
          type={type}
          value={value}
          onChange={onChange}
          disabled={disabled}
          placeholder={placeholder || ''}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          className="w-full bg-transparent pt-6 pb-2 pl-11 pr-11 text-sm text-cyber-text font-mono outline-none placeholder:text-cyber-muted/40"
        />
        {rightEl && (
          <div className="absolute right-4 top-1/2 -translate-y-1/2">{rightEl}</div>
        )}
      </div>
      <AnimatePresence>
        {error && (
          <motion.p
            initial={{ opacity: 0, height: 0, marginTop: 0 }}
            animate={{ opacity: 1, height: 'auto', marginTop: 4 }}
            exit={{ opacity: 0, height: 0, marginTop: 0 }}
            className="flex items-center gap-1.5 text-red-400 text-xs font-mono px-1"
          >
            <AlertCircle className="w-3 h-3 flex-shrink-0" />
            {error}
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function AuthPage() {
  const [mode,     setMode]     = useState('login');
  const [form,     setForm]     = useState({ username: '', email: '', password: '' });
  const [showPass, setShowPass] = useState(false);
  const [loading,  setLoading]  = useState(false);
  const [success,  setSuccess]  = useState(false);
  const [errors,   setErrors]   = useState({});
  const { login } = useAuth();

  const validate = () => {
    const errs = {};
    if (mode === 'register' && form.username.trim().length < 3)
      errs.username = 'Min 3 characters required';
    if (!isValidEmail(form.email))
      errs.email = 'Enter a valid email address';
    if (form.password.length < 6)
      errs.password = 'Min 6 characters required';
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    setLoading(true);
    try {
      const fn      = mode === 'login' ? authLogin : authRegister;
      const payload = mode === 'login'
        ? { email: form.email, password: form.password }
        : { username: form.username, email: form.email, password: form.password };
      const data = await fn(payload);
      setSuccess(true);
      toast.success(mode === 'login'
        ? `Welcome back, ${data.user?.username || 'Operator'}!`
        : 'Account created — access granted');
      setTimeout(() => login(data.token, data.user), 1400);
    } catch (err) {
      setErrors({ submit: err.message });
      setLoading(false);
    }
  };

  const set = (field) => (e) => {
    setForm(f => ({ ...f, [field]: e.target.value }));
    if (errors[field]) setErrors(p => ({ ...p, [field]: '' }));
  };

  const pwStrength = mode === 'register' ? getPasswordStrength(form.password) : null;

  return (
    <div className="min-h-screen bg-cyber-bg flex items-center justify-center p-4 relative overflow-hidden">
      <GridBackground />
      <div className="scan-line" />

      <AnimatePresence mode="wait">
        {success ? (
          /* ── Success state ──────────────────────────────── */
          <motion.div
            key="success"
            initial={{ opacity: 0, scale: 0.85 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.45, ease: 'easeOut' }}
            className="flex flex-col items-center gap-6 text-center"
          >
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ delay: 0.1, type: 'spring', stiffness: 180, damping: 14 }}
              className="relative"
            >
              <div className="w-28 h-28 rounded-full bg-emerald-500/15 border-2 border-emerald-500/60 flex items-center justify-center"
                style={{ boxShadow: '0 0 60px rgba(16,185,129,0.35), 0 0 120px rgba(16,185,129,0.1)' }}>
                <CheckCircle className="w-14 h-14 text-emerald-400" />
              </div>
              {/* Ripple rings */}
              {[1, 2].map(i => (
                <motion.div
                  key={i}
                  className="absolute inset-0 rounded-full border border-emerald-500/30"
                  initial={{ scale: 1, opacity: 0.6 }}
                  animate={{ scale: 1.6 + i * 0.4, opacity: 0 }}
                  transition={{ duration: 1.5, delay: i * 0.3, repeat: Infinity }}
                />
              ))}
            </motion.div>

            <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35 }}>
              <p className="font-display text-2xl font-bold text-white">Access Granted</p>
              <p className="font-mono text-sm text-cyber-muted mt-1">Initializing secure session...</p>
            </motion.div>

            <motion.div
              className="w-72 h-1 bg-cyber-border rounded-full overflow-hidden"
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5 }}
            >
              <motion.div
                className="h-full rounded-full"
                style={{ background: 'linear-gradient(90deg, #10b981, #00d4ff)' }}
                initial={{ width: '0%' }}
                animate={{ width: '100%' }}
                transition={{ duration: 1.2, delay: 0.55, ease: 'easeInOut' }}
              />
            </motion.div>
          </motion.div>

        ) : (
          /* ── Auth form ──────────────────────────────────── */
          <motion.div
            key="form"
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -16 }}
            transition={{ duration: 0.4 }}
            className="w-full max-w-md relative z-10"
          >
            {/* Logo header */}
            <motion.div
              className="flex flex-col items-center mb-8"
              initial={{ opacity: 0, y: -16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
            >
              <div className="relative mb-4">
                <Shield
                  className="w-16 h-16 text-cyber-accent"
                  style={{ filter: 'drop-shadow(0 0 16px #00d4ff70)' }}
                />
                {/* Pulse rings */}
                {[1, 2].map(i => (
                  <motion.div
                    key={i}
                    className="absolute inset-0"
                    animate={{ scale: [1, 1.35 + i * 0.15], opacity: [0.4, 0] }}
                    transition={{ duration: 2, delay: i * 0.6, repeat: Infinity }}
                  >
                    <Shield className="w-16 h-16 text-cyber-accent" />
                  </motion.div>
                ))}
              </div>

              <h1 className="font-display text-3xl font-bold text-white tracking-tight">
                CyberDefend <span className="text-cyber-accent">AI</span>
              </h1>
              <p className="font-mono text-xs text-cyber-muted mt-1.5 tracking-widest">
                EXPLAINABLE AI CYBER DEFENSE SYSTEM
              </p>

              {/* Capability badges */}
              <div className="flex gap-2 mt-4">
                {['ML Powered', 'XAI Engine', 'Real-time'].map(tag => (
                  <span key={tag} className="font-mono text-[9px] px-2 py-1 rounded-md bg-cyber-surface border border-cyber-border text-cyber-muted tracking-widest">
                    {tag.toUpperCase()}
                  </span>
                ))}
              </div>
            </motion.div>

            {/* Card */}
            <motion.div
              className="cyber-card rounded-2xl p-8"
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.15 }}
              style={{ boxShadow: '0 0 60px rgba(0,212,255,0.05), 0 4px 32px rgba(0,0,0,0.5)' }}
            >
              <StatusBar />

              {/* Mode toggle */}
              <div className="flex rounded-xl bg-cyber-bg border border-cyber-border p-1 mb-7">
                {['login', 'register'].map(m => (
                  <button
                    key={m}
                    onClick={() => { setMode(m); setErrors({}); }}
                    className={`relative flex-1 py-2.5 rounded-lg font-mono text-xs font-semibold tracking-wider transition-all uppercase ${
                      mode === m
                        ? 'text-white'
                        : 'text-cyber-muted hover:text-white'
                    }`}
                  >
                    {mode === m && (
                      <motion.span
                        layoutId="auth-pill"
                        className="absolute inset-0 rounded-lg bg-cyber-accent/12 border border-cyber-accent/30"
                        transition={{ type: 'spring', bounce: 0.2, duration: 0.4 }}
                      />
                    )}
                    <span className="relative z-10">
                      {m === 'login' ? '⬜ Sign In' : '＋ Register'}
                    </span>
                  </button>
                ))}
              </div>

              {/* Form */}
              <AnimatePresence mode="wait">
                <motion.form
                  key={mode}
                  initial={{ opacity: 0, x: mode === 'login' ? -16 : 16 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: mode === 'login' ? 16 : -16 }}
                  transition={{ duration: 0.22 }}
                  onSubmit={handleSubmit}
                  className="space-y-4"
                >
                  {/* Username – register only */}
                  {mode === 'register' && (
                    <CyberInput
                      label="USERNAME"
                      icon={User}
                      value={form.username}
                      onChange={set('username')}
                      error={errors.username}
                      disabled={loading}
                      placeholder="at least 3 characters"
                    />
                  )}

                  <CyberInput
                    label="EMAIL ADDRESS"
                    icon={Mail}
                    type="email"
                    value={form.email}
                    onChange={set('email')}
                    error={errors.email}
                    disabled={loading}
                    placeholder="operator@domain.com"
                  />

                  <CyberInput
                    label="PASSWORD"
                    icon={Lock}
                    type={showPass ? 'text' : 'password'}
                    value={form.password}
                    onChange={set('password')}
                    error={errors.password}
                    disabled={loading}
                    placeholder="min 6 characters"
                    rightEl={
                      <button
                        type="button"
                        onClick={() => setShowPass(!showPass)}
                        className="text-cyber-muted hover:text-white transition-colors"
                      >
                        {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    }
                  />

                  {/* Password strength bar */}
                  {mode === 'register' && form.password.length > 0 && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      className="space-y-1.5"
                    >
                      <div className="h-1 bg-cyber-border rounded-full overflow-hidden">
                        <motion.div
                          className="h-full rounded-full transition-all duration-500"
                          style={{ width: pwStrength.width, background: pwStrength.color,
                            boxShadow: `0 0 8px ${pwStrength.color}60` }}
                          animate={{ width: pwStrength.width }}
                        />
                      </div>
                      <p className="font-mono text-[10px] tracking-widest" style={{ color: pwStrength.color }}>
                        PASSWORD STRENGTH: {pwStrength.label.toUpperCase()}
                      </p>
                    </motion.div>
                  )}

                  {/* Submit error */}
                  <AnimatePresence>
                    {errors.submit && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        className="flex items-center gap-2 p-3 rounded-xl bg-red-500/10 border border-red-500/25"
                      >
                        <AlertCircle className="w-4 h-4 text-red-400 flex-shrink-0" />
                        <p className="text-red-400 text-xs font-mono">{errors.submit}</p>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* Submit button */}
                  <button
                    type="submit"
                    disabled={loading}
                    className="cyber-btn w-full py-3.5 rounded-xl font-mono text-sm font-bold flex items-center justify-center gap-2.5 tracking-wider mt-2"
                  >
                    {loading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Authenticating...
                      </>
                    ) : (
                      <>
                        <Shield className="w-4 h-4" />
                        {mode === 'login' ? 'Sign In' : 'Create Account'}
                        <ArrowRight className="w-4 h-4 ml-auto opacity-60" />
                      </>
                    )}
                  </button>
                </motion.form>
              </AnimatePresence>

              {/* Divider */}
              <div className="flex items-center gap-3 my-5">
                <div className="flex-1 h-px bg-cyber-border" />
                <span className="font-mono text-[10px] text-cyber-muted tracking-widest">OR</span>
                <div className="flex-1 h-px bg-cyber-border" />
              </div>

              {/* Guest mode */}
              <button
                onClick={() => {
                  setSuccess(true);
                  setTimeout(() => login('guest', { username: 'Guest', email: 'guest@local' }), 1400);
                }}
                className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl border border-cyber-border text-cyber-muted text-xs font-mono hover:text-white hover:border-cyber-muted/60 transition-all"
              >
                <Cpu className="w-3.5 h-3.5" />
                Continue as Guest — No account needed
              </button>
            </motion.div>

            {/* Footer note */}
            <p className="text-center font-mono text-[10px] text-cyber-muted/50 mt-5 tracking-wider">
              PROTECTED BY CYBERDEFEND AI · ALL SESSIONS ENCRYPTED · v2.0
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
