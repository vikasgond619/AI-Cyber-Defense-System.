/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      /* ─ COLORS ─────────────────────────────────────────────── */
      colors: {
        cyber: {
          bg:       '#080c14',
          surface:  '#0d1421',
          card:     '#111827',
          card2:    '#1c2028',
          card3:    '#262a33',
          border:   '#1e2d45',
          accent:   '#00d4ff',
          accent2:  '#7c3aed',
          tint:     '#3cd7ff',
          safe:     '#10b981',
          low:      '#84cc16',
          medium:   '#f59e0b',
          high:     '#f97316',
          critical: '#ef4444',
          text:     '#dfe2ee',
          muted:    '#64748b',
          faint:    '#3c494e',
        },
      },

      /* ─ FONTS ───────────────────────────────────────────────── */
      fontFamily: {
        mono:    ['"JetBrains Mono"', '"Fira Code"', 'monospace'],
        display: ['"Space Grotesk"', 'sans-serif'],
        body:    ['"Inter"', 'sans-serif'],
      },

      /* ─ ANIMATIONS ──────────────────────────────────────────── */
      animation: {
        'pulse-slow':   'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'pulse-cyan':   'pulseGlow 2.5s ease-in-out infinite',
        'pulse-red':    'pulseRed 1.8s ease-in-out infinite',
        'scan':         'scanDown 5s linear infinite',
        'glow':         'glow 2s ease-in-out infinite alternate',
        'float':        'float 5s ease-in-out infinite',
        'fade-in-up':   'fadeInUp 0.4s cubic-bezier(0.22, 1, 0.36, 1) forwards',
        'fade-in':      'fadeIn 0.35s ease forwards',
        'scale-in':     'scaleIn 0.35s cubic-bezier(0.22, 1, 0.36, 1) forwards',
        'slide-left':   'slideInLeft 0.35s cubic-bezier(0.22, 1, 0.36, 1) forwards',
        'shimmer':      'shimmer 1.8s infinite',
        'alert-pulse':  'alertPulse 3s ease-in-out infinite',
        'ping-glow':    'pingGlow 2s cubic-bezier(0, 0, 0.2, 1) infinite',
        'orb-float':    'orbFloat 12s ease-in-out infinite',
      },

      keyframes: {
        scanDown: {
          '0%':   { top: '-2px' },
          '100%': { top: '100vh' },
        },
        pulseGlow: {
          '0%, 100%': { boxShadow: '0 0 8px rgba(0,212,255,0.3)' },
          '50%':       { boxShadow: '0 0 24px rgba(0,212,255,0.7), 0 0 48px rgba(0,212,255,0.2)' },
        },
        pulseRed: {
          '0%, 100%': { boxShadow: '0 0 8px rgba(239,68,68,0.3)' },
          '50%':       { boxShadow: '0 0 24px rgba(239,68,68,0.7), 0 0 48px rgba(239,68,68,0.2)' },
        },
        glow: {
          '0%':   { boxShadow: '0 0 5px #00d4ff40' },
          '100%': { boxShadow: '0 0 20px #00d4ff80, 0 0 40px #00d4ff40' },
        },
        float: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%':       { transform: 'translateY(-8px)' },
        },
        fadeInUp: {
          from: { opacity: '0', transform: 'translateY(16px)' },
          to:   { opacity: '1', transform: 'translateY(0)' },
        },
        fadeIn: {
          from: { opacity: '0' },
          to:   { opacity: '1' },
        },
        scaleIn: {
          from: { opacity: '0', transform: 'scale(0.9)' },
          to:   { opacity: '1', transform: 'scale(1)' },
        },
        slideInLeft: {
          from: { opacity: '0', transform: 'translateX(-20px)' },
          to:   { opacity: '1', transform: 'translateX(0)' },
        },
        shimmer: {
          '0%':   { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
        alertPulse: {
          '0%, 100%': { boxShadow: '0 0 0 0 rgba(239,68,68,0)' },
          '50%':       { boxShadow: '0 0 0 4px rgba(239,68,68,0.08)' },
        },
        pingGlow: {
          '0%':         { transform: 'scale(1)',   opacity: '0.4' },
          '75%, 100%':  { transform: 'scale(1.5)', opacity: '0' },
        },
        orbFloat: {
          '0%, 100%': { transform: 'translate(0, 0) scale(1)' },
          '33%':       { transform: 'translate(30px, -20px) scale(1.05)' },
          '66%':       { transform: 'translate(-15px, 25px) scale(0.97)' },
        },
      },

      /* ─ BACKGROUND IMAGES ───────────────────────────────────── */
      backgroundImage: {
        'grid-pattern': `
          linear-gradient(rgba(0,212,255,0.03) 1px, transparent 1px),
          linear-gradient(90deg, rgba(0,212,255,0.03) 1px, transparent 1px)
        `,
        'cyber-gradient': 'linear-gradient(135deg, #080c14 0%, #0d1421 50%, #111827 100%)',
        'accent-gradient': 'linear-gradient(135deg, #00d4ff, #7c3aed)',
        'glass-gradient': 'linear-gradient(135deg, rgba(0,212,255,0.08) 0%, rgba(124,58,237,0.04) 100%)',
      },
      backgroundSize: {
        'grid': '40px 40px',
      },

      /* ─ BOX SHADOWS ─────────────────────────────────────────── */
      boxShadow: {
        'cyan-glow':   '0 0 24px rgba(0, 212, 255, 0.35)',
        'cyan-sm':     '0 0 12px rgba(0, 212, 255, 0.2)',
        'red-glow':    '0 0 24px rgba(239, 68, 68, 0.35)',
        'green-glow':  '0 0 24px rgba(16, 185, 129, 0.35)',
        'amber-glow':  '0 0 24px rgba(245, 158, 11, 0.35)',
        'glass':       '0 8px 32px rgba(0, 0, 0, 0.4), inset 0 1px 0 rgba(0, 212, 255, 0.06)',
        'card':        '0 4px 16px rgba(0, 0, 0, 0.3), 0 1px 4px rgba(0, 0, 0, 0.2)',
      },

      /* ─ BACKDROP BLUR ───────────────────────────────────────── */
      backdropBlur: {
        'glass': '12px',
        'heavy': '24px',
      },

      /* ─ SPACING / SIZING ────────────────────────────────────── */
      borderRadius: {
        'xl':  '12px',
        '2xl': '16px',
        '3xl': '20px',
      },
    },
  },
  plugins: [],
};
