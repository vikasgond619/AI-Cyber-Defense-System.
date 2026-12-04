import React, { createContext, useContext, useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, NavLink } from 'react-router-dom';
import { Toaster, toast } from 'react-hot-toast';
import {
  Shield, Activity, History, Bell, Wifi, WifiOff,
  LayoutDashboard, Menu, X, AlertTriangle, Moon, Sun, LogOut, User,
  Settings, ChevronRight
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useSocket } from './hooks/useSocket';
import { AuthProvider, useAuth } from './context/AuthContext';
import Dashboard from './pages/Dashboard';
import HistoryPage from './pages/HistoryPage';
import AlertsPage from './pages/AlertsPage';
import AuthPage from './pages/AuthPage';

// Global context for socket/alerts
export const AppContext = createContext({});
export const useApp = () => useContext(AppContext);

// ─── SIDEBAR ────────────────────────────────────────────────────────────────
function Sidebar({ isOpen, onClose, alertCount }) {
  const { logout, user } = useAuth();

  const navItems = [
    { to: '/',        icon: LayoutDashboard, label: 'Dashboard',   color: 'text-cyber-accent' },
    { to: '/history', icon: History,          label: 'Scan History', color: 'text-cyan-400' },
    { to: '/alerts',  icon: Bell,             label: 'Alerts',      color: 'text-red-400',  badge: alertCount },
  ];

  return (
    <>
      {/* Mobile overlay */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            key="overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 bg-black/70 z-40 lg:hidden backdrop-blur-sm"
            onClick={onClose}
          />
        )}
      </AnimatePresence>

      <aside
        className={`
          fixed top-0 left-0 h-full w-64 z-50 flex flex-col
          bg-cyber-surface border-r border-cyber-border sidebar-glow
          transform transition-transform duration-300 ease-out
          ${isOpen ? 'translate-x-0' : '-translate-x-full'}
          lg:translate-x-0 lg:static lg:z-auto
        `}
      >
        {/* Background gradient overlay */}
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          <div className="absolute top-0 left-0 w-full h-32 bg-gradient-to-b from-cyber-accent/5 to-transparent" />
          <div className="absolute bottom-0 left-0 w-full h-32 bg-gradient-to-t from-cyber-accent2/5 to-transparent" />
        </div>

        {/* Logo */}
        <div className="relative flex items-center gap-3 px-5 py-5 border-b border-cyber-border">
          <div className="relative flex-shrink-0">
            {/* Ping glow behind shield */}
            <div
              className="absolute inset-0 animate-ping-glow"
              style={{ color: '#00d4ff' }}
            >
              <Shield className="w-8 h-8 text-cyber-accent opacity-30" />
            </div>
            <Shield
              className="relative w-8 h-8 text-cyber-accent"
              style={{ filter: 'drop-shadow(0 0 8px #00d4ff80)' }}
            />
          </div>
          <div className="flex-1 min-w-0">
            <div className="font-display font-bold text-cyber-text text-sm leading-none text-glow">
              CyberDefend
            </div>
            <div className="font-mono text-[10px] text-cyber-muted mt-0.5 tracking-wider">
              AI Security Suite v2.0
            </div>
          </div>
          <button
            onClick={onClose}
            className="ml-auto lg:hidden text-cyber-muted hover:text-white transition-colors p-1"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Terminal label */}
        <div className="px-5 pt-4 pb-1">
          <span className="section-label">Navigation</span>
        </div>

        {/* Nav */}
        <nav className="flex-1 px-3 py-2 space-y-1">
          {navItems.map(({ to, icon: Icon, label, color, badge }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              onClick={onClose}
              className={({ isActive }) => `
                relative flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium
                transition-all duration-200 group
                ${isActive
                  ? 'nav-active'
                  : 'text-cyber-muted hover:text-white hover:bg-white/5 border border-transparent hover-flicker'
                }
              `}
            >
              {({ isActive }) => (
                <>
                  <Icon className={`w-4 h-4 flex-shrink-0 ${isActive ? color : 'text-cyber-muted group-hover:text-white transition-colors'}`} />
                  <span className="font-mono text-xs flex-1">{label}</span>
                  {badge > 0 && (
                    <span className="flex-shrink-0 px-1.5 py-0.5 rounded-full bg-red-500/20 border border-red-500/30 text-red-400 font-mono text-[10px] animate-pulse-slow">
                      {badge}
                    </span>
                  )}
                  {isActive && (
                    <ChevronRight className="w-3 h-3 text-cyber-accent" />
                  )}
                </>
              )}
            </NavLink>
          ))}
        </nav>

        {/* Status bar at bottom */}
        <div className="px-3 pb-3 space-y-2">
          {/* System status */}
          <div className="px-4 py-2.5 rounded-xl bg-cyber-surface/60 border border-cyber-border">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] text-cyber-muted tracking-wider">SYS STATUS</span>
              <div className="flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse" />
                <span className="font-mono text-[10px] text-green-400">NOMINAL</span>
              </div>
            </div>
          </div>

          {/* User info */}
          {user && (
            <div className="flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-cyber-surface/60 border border-cyber-border">
              <div className="w-7 h-7 rounded-full bg-cyber-accent/10 border border-cyber-accent/30 flex items-center justify-center flex-shrink-0">
                <User className="w-3.5 h-3.5 text-cyber-accent" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-mono text-[11px] text-cyber-text truncate leading-none">{user.username}</p>
                <p className="font-mono text-[10px] text-cyber-muted mt-0.5">Operator</p>
              </div>
            </div>
          )}

          {/* Logout */}
          <button
            onClick={logout}
            className="w-full flex items-center gap-2.5 px-4 py-2.5 rounded-xl text-cyber-muted
              hover:text-red-400 hover:bg-red-500/5 hover:border-red-500/20
              border border-transparent transition-all duration-200 font-mono text-xs"
          >
            <LogOut className="w-3.5 h-3.5" />
            Terminate Session
          </button>
        </div>
      </aside>
    </>
  );
}

// ─── TOPBAR ──────────────────────────────────────────────────────────────────
function TopBar({ onMenuClick, connected, liveAlerts, darkMode, toggleDark }) {
  const [currentTime, setCurrentTime] = useState(new Date());

  // Live clock
  useEffect(() => {
    const t = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  const timeStr = currentTime.toLocaleTimeString('en-US', {
    hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit'
  });

  return (
    <header className="topbar-glass sticky top-0 z-30 flex items-center gap-3 px-5 py-3">
      <button
        onClick={onMenuClick}
        className="lg:hidden text-cyber-muted hover:text-white transition-colors p-1"
      >
        <Menu className="w-5 h-5" />
      </button>

      {/* Sentinel Command label */}
      <div className="hidden lg:flex items-center gap-2">
        <span className="font-mono text-[11px] text-cyber-muted tracking-widest uppercase">
          Sentinel Command
        </span>
        <span className="w-1 h-1 rounded-full bg-cyber-accent animate-pulse" />
      </div>

      <div className="flex-1" />

      {/* Live clock */}
      <div className="hidden md:flex items-center gap-1 px-3 py-1.5 rounded-lg bg-cyber-surface border border-cyber-border">
        <span className="font-mono text-xs text-cyber-muted">{timeStr}</span>
      </div>

      {/* Live alerts badge */}
      <AnimatePresence>
        {liveAlerts.length > 0 && (
          <motion.div
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.8, opacity: 0 }}
            className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-red-500/10 border border-red-500/30 animate-pulse-slow"
          >
            <AlertTriangle className="w-3.5 h-3.5 text-red-400" />
            <span className="font-mono text-xs text-red-400">
              {liveAlerts.length} LIVE ALERT{liveAlerts.length > 1 ? 'S' : ''}
            </span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Dark mode toggle */}
      <button
        onClick={toggleDark}
        className="p-2 rounded-xl bg-cyber-surface border border-cyber-border hover:border-cyber-accent/40 text-cyber-muted hover:text-cyber-accent transition-all flex items-center justify-center"
        title="Toggle light/dark theme"
      >
        <AnimatePresence mode="wait" initial={false}>
          <motion.span
            key={darkMode ? 'dark' : 'light'}
            initial={{ rotate: -90, opacity: 0 }}
            animate={{ rotate: 0, opacity: 1 }}
            exit={{ rotate: 90, opacity: 0 }}
            transition={{ duration: 0.15 }}
          >
            {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-indigo-600" />}
          </motion.span>
        </AnimatePresence>
      </button>
    </header>
  );
}

// ─── APP SHELL ────────────────────────────────────────────────────────────────
function AppShell() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(() => {
    const saved = localStorage.getItem('cyber_theme');
    return saved !== null ? saved === 'dark' : true;
  });
  const { connected, alerts, clearAlerts, removeAlert } = useSocket();
  const { isLoggedIn, loading } = useAuth();

  // Live alert toasts
  useEffect(() => {
    if (alerts.length > 0) {
      const latest = alerts[0];
      toast.custom((t) => (
        <motion.div
          initial={{ opacity: 0, y: -16, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, scale: 0.95 }}
          className={`cyber-toast rounded-2xl p-4 max-w-sm border border-red-500/40 ${t.visible ? '' : 'opacity-0'}`}
        >
          <div className="flex items-start gap-3">
            <div className="w-8 h-8 rounded-full bg-red-500/20 border border-red-500/30 flex items-center justify-center flex-shrink-0 animate-pulse-red">
              <AlertTriangle className="w-4 h-4 text-red-400" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-mono text-xs text-red-400 font-semibold tracking-wider">HIGH RISK DETECTED</p>
              <p className="text-sm text-white mt-1 truncate">{latest.threatClassification}</p>
              <p className="font-mono text-xs text-cyber-muted mt-1">Risk Score: {latest.riskScore}/100</p>
            </div>
            <button
              onClick={() => toast.dismiss(t.id)}
              className="text-cyber-muted hover:text-white transition-colors flex-shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </motion.div>
      ), { duration: 6000, position: 'top-right' });
    }
  }, [alerts.length]); // eslint-disable-line

  // Apply theme
  useEffect(() => {
    document.documentElement.classList.toggle('light-mode', !darkMode);
    document.body.classList.toggle('light-mode', !darkMode);
    localStorage.setItem('cyber_theme', darkMode ? 'dark' : 'light');
  }, [darkMode]);

  if (loading) {
    return (
      <div className="min-h-screen bg-cyber-bg flex items-center justify-center">
        <div className="relative">
          <div className="animate-ping-glow absolute inset-0">
            <Shield className="w-12 h-12 text-cyber-accent opacity-20" />
          </div>
          <Shield
            className="w-12 h-12 text-cyber-accent animate-pulse"
            style={{ filter: 'drop-shadow(0 0 12px #00d4ff80)' }}
          />
        </div>
      </div>
    );
  }

  if (!isLoggedIn) return <AuthPage />;

  return (
    <AppContext.Provider value={{ connected, liveAlerts: alerts, clearAlerts, removeAlert }}>
      <div className={`flex h-screen overflow-hidden ${!darkMode ? 'light-mode' : ''}`}
           style={{ background: 'var(--cyber-bg)' }}>

        {/* Scanning line */}
        <div className="scan-line" />

        {/* Background orbs */}
        <div className="fixed pointer-events-none inset-0 overflow-hidden">
          <div className="orb-cyan" style={{ top: '-100px', left: '-100px' }} />
          <div className="orb-purple" style={{ bottom: '-100px', right: '-100px' }} />
        </div>

        {/* Grid background */}
        <div className="bg-grid fixed inset-0 pointer-events-none" />

        <Sidebar
          isOpen={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
          alertCount={alerts.length}
        />

        <div className="relative flex-1 flex flex-col overflow-hidden">
          <TopBar
            onMenuClick={() => setSidebarOpen(true)}
            connected={connected}
            liveAlerts={alerts}
            darkMode={darkMode}
            toggleDark={() => setDarkMode(!darkMode)}
          />
          <main className="flex-1 overflow-y-auto scrollable-y">
            <AnimatePresence mode="wait">
              <Routes>
                <Route path="/"        element={<Dashboard />} />
                <Route path="/history" element={<HistoryPage />} />
                <Route path="/alerts"  element={<AlertsPage />} />
              </Routes>
            </AnimatePresence>
          </main>
        </div>
      </div>

      <Toaster
        toastOptions={{
          style: { background: 'transparent', padding: 0, boxShadow: 'none', border: 'none' },
        }}
      />
    </AppContext.Provider>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppShell />
      </AuthProvider>
    </BrowserRouter>
  );
}
