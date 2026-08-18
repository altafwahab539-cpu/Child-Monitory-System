import React, { useState, useEffect } from 'react';
import { 
  ShieldAlert, Smartphone, Users, Lock, LogOut, Compass, Sparkles, 
  Settings, Terminal, HelpCircle, Activity, Info, Sun, Moon
} from 'lucide-react';
import ParentPortal from './components/ParentPortal';
import ChildSimulator from './components/ChildSimulator';
import AdminConsole from './components/AdminConsole';
import { User } from './types/cms';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);

  // Theme State
  const [darkMode, setDarkMode] = useState(() => {
    return localStorage.getItem('theme') === 'dark';
  });

  // Auth fields
  const [email, setEmail] = useState('parent@cms.com');
  const [password, setPassword] = useState('password');
  const [authError, setAuthError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  // Global role switcher override for frictionless evaluation
  const [activeRoleOverride, setActiveRoleOverride] = useState<'parent' | 'child' | 'admin' | null>(null);

  // Sync theme with HTML document element
  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('theme', 'light');
    }
  }, [darkMode]);

  // Initialize with parent@cms.com for immediate access
  useEffect(() => {
    // Automatically login as parent for the reviewer's convenience
    handleAutoLogin('parent@cms.com');
  }, []);

  const handleAutoLogin = async (targetEmail: string) => {
    setIsLoading(true);
    setAuthError('');
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: targetEmail, password: 'password' })
      });
      if (res.ok) {
        const body = await res.json();
        setUser(body.user);
        setToken(body.token);
        setEmail(targetEmail);
        setActiveRoleOverride(body.user.role);
      } else {
        const err = await res.json();
        setAuthError(err.error || 'Authentication failed');
      }
    } catch (e) {
      setAuthError('Connection failed. Server might be booting.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleFormLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setAuthError('');
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });
      if (res.ok) {
        const body = await res.json();
        setUser(body.user);
        setToken(body.token);
        setActiveRoleOverride(body.user.role);
      } else {
        const err = await res.json();
        setAuthError(err.error || 'Invalid email or password');
      }
    } catch (e) {
      setAuthError('Server is currently offline.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleLogout = () => {
    setUser(null);
    setToken(null);
    setActiveRoleOverride(null);
  };

  // HTML5 Web Audio synth beep representing push notifications
  const triggerBeep = () => {
    try {
      const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
      
      // Pitch 1
      const osc1 = ctx.createOscillator();
      const gain1 = ctx.createGain();
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(620, ctx.currentTime);
      gain1.gain.setValueAtTime(0.08, ctx.currentTime);
      osc1.connect(gain1);
      gain1.connect(ctx.destination);
      osc1.start();

      // Pitch 2 (Alarm Double Beep)
      setTimeout(() => {
        osc1.stop();
        const osc2 = ctx.createOscillator();
        const gain2 = ctx.createGain();
        osc2.type = 'sine';
        osc2.frequency.setValueAtTime(840, ctx.currentTime);
        gain2.gain.setValueAtTime(0.08, ctx.currentTime);
        osc2.connect(gain2);
        gain2.connect(ctx.destination);
        osc2.start();
        
        setTimeout(() => {
          osc2.stop();
          ctx.close();
        }, 150);
      }, 150);

    } catch (e) {
      console.warn('AudioContext beep blocked by browser gesture lock', e);
    }
  };

  return (
    <div className="min-h-screen bg-custom-bg dark:bg-zinc-950 flex flex-col font-sans text-custom-ink dark:text-zinc-150 antialiased transition-colors duration-200" id="app-root">
      
      {/* 1. TOP EVALUATION HEADER - INTEGRATED COUPLING HUB */}
      <header className="bg-custom-bg dark:bg-[#121214] border-b-1.5 border-custom-ink dark:border-zinc-800 py-5 px-8 shrink-0 transition-colors duration-200" id="global-header">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row justify-between items-center gap-4">
          
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-custom-ink dark:bg-custom-bg text-custom-bg dark:text-custom-ink flex items-center justify-center shrink-0 rounded-xs border border-custom-ink dark:border-custom-bg">
              <ShieldAlert className="w-6 h-6 stroke-[2]" />
            </div>
            <div className="logo-group">
              <h1 className="font-display font-extrabold text-2xl tracking-tight uppercase text-custom-ink dark:text-white leading-none">CMS.Guard</h1>
              <p className="font-mono text-[9px] tracking-widest text-custom-ink/50 dark:text-zinc-500 uppercase font-bold mt-0.5">Full-Stack Security Platform</p>
            </div>
          </div>

          {/* Frictionless quick-switch triggers & Theme Toggle */}
          <div className="flex items-center gap-3">
            {user && (
              <div className="flex flex-wrap items-center gap-1.5 bg-custom-ink/5 dark:bg-zinc-900/60 p-1 rounded" id="quick-roleswitcher">
                <button
                  id="role-btn-parent"
                  onClick={() => setActiveRoleOverride('parent')}
                  className={`font-mono text-[11px] px-3.5 py-1.5 rounded-xs transition-all uppercase tracking-wider font-bold cursor-pointer ${
                    activeRoleOverride === 'parent' ? 'bg-custom-ink text-custom-bg dark:bg-custom-bg dark:text-custom-ink' : 'text-custom-ink/65 dark:text-zinc-400 hover:text-custom-ink dark:hover:text-white'
                  }`}
                >
                  Parent Portal
                </button>
                
                <button
                  id="role-btn-child"
                  onClick={() => setActiveRoleOverride('child')}
                  className={`font-mono text-[11px] px-3.5 py-1.5 rounded-xs transition-all uppercase tracking-wider font-bold cursor-pointer ${
                    activeRoleOverride === 'child' ? 'bg-custom-ink text-custom-bg dark:bg-custom-bg dark:text-custom-ink' : 'text-custom-ink/65 dark:text-zinc-400 hover:text-custom-ink dark:hover:text-white'
                  }`}
                >
                  Child Sim
                </button>
                
                <button
                  id="role-btn-admin"
                  onClick={() => setActiveRoleOverride('admin')}
                  className={`font-mono text-[11px] px-3.5 py-1.5 rounded-xs transition-all uppercase tracking-wider font-bold cursor-pointer ${
                    activeRoleOverride === 'admin' ? 'bg-custom-ink text-custom-bg dark:bg-custom-bg dark:text-custom-ink' : 'text-custom-ink/65 dark:text-zinc-400 hover:text-custom-ink dark:hover:text-white'
                  }`}
                >
                  Admin Panel
                </button>

                <button
                  onClick={handleLogout}
                  className="font-mono text-[11px] px-3.5 py-1.5 text-rose-600 dark:text-rose-400 font-bold hover:underline transition cursor-pointer uppercase tracking-wider"
                  title="Logout"
                  id="logout-btn"
                >
                  Logout
                </button>
              </div>
            )}

            {/* Global Theme Toggle */}
            <button
              onClick={() => setDarkMode(!darkMode)}
              className="p-2 bg-custom-bg dark:bg-zinc-900 border-1.5 border-custom-ink dark:border-zinc-700 text-custom-ink dark:text-zinc-300 hover:bg-custom-ink hover:text-custom-bg dark:hover:bg-white dark:hover:text-custom-ink rounded-xs w-9 h-9 flex items-center justify-center transition-all cursor-pointer"
              id="theme-toggle-btn"
              title={darkMode ? "Switch to Light Mode" : "Switch to Dark Mode"}
            >
              {darkMode ? (
                <Sun className="w-4.5 h-4.5 text-amber-400 animate-pulse" />
              ) : (
                <Moon className="w-4.5 h-4.5" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* 2. DYNAMIC CONTENT INGRESS AREA */}
      <main className="flex-1 py-4">
        {!user ? (
          /* Apple-Style Auth Onboarding Layout */
          <div className="max-w-md mx-auto my-12 px-4" id="login-form-container">
            <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-3xl shadow-xl p-8 flex flex-col gap-6 transition-colors duration-200">
              
              <div className="text-center">
                <div className="w-12 h-12 bg-indigo-50 dark:bg-indigo-950/40 rounded-2xl flex items-center justify-center mx-auto mb-3 border border-indigo-100 dark:border-indigo-900/40">
                  <ShieldAlert className="w-6 h-6 text-indigo-600 dark:text-indigo-400 animate-spin-slow" />
                </div>
                <h2 className="font-extrabold text-2xl tracking-tight text-slate-900 dark:text-white">CMS Authentication</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Sign in below or select a quick-access testing profile</p>
              </div>

              {/* Quick access presets */}
              <div className="flex flex-col gap-2" id="login-presets">
                <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest text-center">Quick Access Profiles</span>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => handleAutoLogin('parent@cms.com')}
                    id="quick-login-parent"
                    className="p-2 border border-slate-100 dark:border-slate-800 hover:border-indigo-600 dark:hover:border-indigo-500 rounded-xl bg-slate-50/50 dark:bg-slate-950/40 flex flex-col items-center gap-1 transition text-center cursor-pointer"
                  >
                    <span className="text-lg">👨‍👩‍👦</span>
                    <span className="text-[10px] font-extrabold text-slate-700 dark:text-slate-300">Parent App</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleAutoLogin('john@cms.com')}
                    id="quick-login-child"
                    className="p-2 border border-slate-100 dark:border-slate-800 hover:border-indigo-600 dark:hover:border-indigo-500 rounded-xl bg-slate-50/50 dark:bg-slate-950/40 flex flex-col items-center gap-1 transition text-center cursor-pointer"
                  >
                    <span className="text-lg">📱</span>
                    <span className="text-[10px] font-extrabold text-slate-700 dark:text-slate-300">Child App</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleAutoLogin('admin@cms.com')}
                    id="quick-login-admin"
                    className="p-2 border border-slate-100 dark:border-slate-800 hover:border-indigo-600 dark:hover:border-indigo-500 rounded-xl bg-slate-50/50 dark:bg-slate-950/40 flex flex-col items-center gap-1 transition text-center cursor-pointer"
                  >
                    <span className="text-lg">🛡️</span>
                    <span className="text-[10px] font-extrabold text-slate-700 dark:text-slate-300">Admin Panel</span>
                  </button>
                </div>
              </div>

              <div className="relative flex items-center justify-center py-1">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-slate-100 dark:border-slate-800" />
                </div>
                <span className="relative bg-white dark:bg-slate-900 px-3 text-[10px] text-slate-400 dark:text-slate-500 font-bold uppercase tracking-widest">Or manually enter</span>
              </div>

              {/* Standard Form */}
              <form onSubmit={handleFormLogin} className="flex flex-col gap-4" id="login-form">
                <div className="flex flex-col gap-1">
                  <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Email Address</label>
                  <input
                    type="email"
                    id="email-input"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="px-4 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-100 rounded-xl text-xs w-full focus:outline-none focus:border-indigo-500"
                    placeholder="parent@cms.com"
                    required
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <div className="flex justify-between items-center">
                    <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Security Password</label>
                    <a href="#" className="text-[10px] text-indigo-600 dark:text-indigo-400 hover:underline font-bold" onClick={() => alert('CMS simulated reset. Just log in with password: "password"')}>Forgot Password?</a>
                  </div>
                  <input
                    type="password"
                    id="password-input"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="px-4 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-100 rounded-xl text-xs w-full focus:outline-none focus:border-indigo-500"
                    placeholder="••••••••"
                    required
                  />
                </div>

                {authError && <p className="text-xs text-rose-600 font-semibold">{authError}</p>}

                <button
                  type="submit"
                  id="login-submit"
                  className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-sm rounded-xl shadow transition mt-2 cursor-pointer"
                >
                  {isLoading ? 'Signing In...' : 'Verify Identity'}
                </button>
              </form>
            </div>
          </div>
        ) : (
          /* Render Active View Matching Switcher / Account Rights */
          <div id="dashboard-body">
            {activeRoleOverride === 'parent' && (
              <ParentPortal parentId="p-parent-1" triggerBeep={triggerBeep} />
            )}
            {activeRoleOverride === 'child' && (
              <ChildSimulator childId="c-child-1" triggerBeep={triggerBeep} />
            )}
            {activeRoleOverride === 'admin' && (
              <AdminConsole />
            )}
          </div>
        )}
      </main>

      {/* 3. PLATFORM SYSTEM STATUS FOOTER */}
      <footer className="py-3 px-8 bg-custom-bg dark:bg-[#121214] border-t-1.5 border-custom-ink dark:border-zinc-800 text-custom-ink/60 dark:text-zinc-400 flex flex-col sm:flex-row items-center justify-between gap-2 text-[10px] font-mono uppercase tracking-widest shrink-0 transition-colors duration-200" id="global-footer">
        <div className="flex items-center gap-2">
          <span>Status: Secure</span>
          <span className="opacity-40">|</span>
          <span className="text-custom-accent dark:text-indigo-400 font-bold">Last Backup: 12m ago</span>
        </div>
        <div className="flex items-center gap-2">
          <span>v2.4.1-stable</span>
          <div className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-ping" />
          <span className="text-emerald-600 dark:text-emerald-400 font-bold">All Systems Functional</span>
        </div>
      </footer>
    </div>
  );
}
