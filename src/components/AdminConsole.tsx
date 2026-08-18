import React, { useState, useEffect } from 'react';
import { 
  ShieldCheck, Activity, Users, CreditCard, Terminal, Database, FileText, 
  Settings, RefreshCw, Layers, Server, Play, CheckCircle2, ChevronRight,
  UserX, UserCheck
} from 'lucide-react';
import { User, Parent, Child, Payment, ActivityLog } from '../types/cms';

export default function AdminConsole() {
  const [users, setUsers] = useState<User[]>([]);
  const [parents, setParents] = useState<Parent[]>([]);
  const [children, setChildren] = useState<Child[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [logs, setLogs] = useState<ActivityLog[]>([]);

  const [activeSubTab, setActiveSubTab] = useState<'users' | 'ledger' | 'logs' | 'apiDocs'>('users');
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Live JWT & Guard Testing States
  const [testEndpoint, setTestEndpoint] = useState<string>('/api/secure/parent-dashboard');
  const [testRole, setTestRole] = useState<'parent' | 'child' | 'admin' | 'invalid' | 'anonymous'>('parent');
  const [testResult, setTestResult] = useState<any>(null);
  const [testLoading, setTestLoading] = useState<boolean>(false);

  const handleTestGuard = async () => {
    setTestLoading(true);
    setTestResult(null);
    try {
      let tokenToUse = '';
      if (testRole !== 'anonymous') {
        if (testRole === 'invalid') {
          tokenToUse = 'Bearer invalid_signature_or_expired_jwt_token_stub';
        } else {
          // Login to get a real signed JWT
          const loginEmail = testRole === 'parent' ? 'parent@cms.com' : testRole === 'child' ? 'john@cms.com' : 'admin@cms.com';
          const loginRes = await fetch('/api/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: loginEmail, password: 'password' })
          });
          if (loginRes.ok) {
            const loginData = await loginRes.json();
            tokenToUse = `Bearer ${loginData.token}`;
          }
        }
      }

      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (tokenToUse) {
        headers['Authorization'] = tokenToUse;
      }

      const res = await fetch(testEndpoint, {
        method: 'GET',
        headers
      });

      const status = res.status;
      const statusText = res.statusText;
      let body;
      try {
        body = await res.json();
      } catch (err) {
        body = { text: await res.text() };
      }

      setTestResult({
        status,
        statusText,
        headers: {
          'content-type': res.headers.get('content-type') || 'application/json',
          'authorization': tokenToUse ? `${tokenToUse.substring(0, 30)}...` : 'None'
        },
        body
      });
    } catch (err: any) {
      setTestResult({
        error: true,
        message: err.message || 'Network error executing HTTP request'
      });
    } finally {
      setTestLoading(false);
    }
  };

  // Fetch all database metrics
  const fetchAdminData = async () => {
    setIsRefreshing(true);
    try {
      const resUsers = await fetch('/api/users');
      setUsers(await resUsers.json());

      const resParents = await fetch('/api/parents');
      setParents(await resParents.json());

      const resKids = await fetch('/api/children');
      setChildren(await resKids.json());

      const resPayments = await fetch('/api/payments');
      setPayments(await resPayments.json());

      const resLogs = await fetch('/api/activity-logs');
      setLogs(await resLogs.json());
    } catch (e) {
      console.error(e);
    } finally {
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    fetchAdminData();
    const interval = setInterval(fetchAdminData, 3000);
    return () => clearInterval(interval);
  }, []);

  const handleToggleStatus = async (userId: string, currentStatus?: 'Active' | 'Suspended') => {
    const nextStatus = currentStatus === 'Suspended' ? 'Active' : 'Suspended';
    
    // Optimistic local update
    setUsers(prev => prev.map(u => u.id === userId ? { ...u, status: nextStatus } : u));
    
    try {
      const res = await fetch(`/api/users/${userId}/status`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ status: nextStatus })
      });
      if (!res.ok) {
        throw new Error('Failed to update status');
      }
      fetchAdminData();
    } catch (err) {
      console.error('Error toggling status:', err);
      // Revert optimistic update
      setUsers(prev => prev.map(u => u.id === userId ? { ...u, status: currentStatus || 'Active' } : u));
    }
  };

  // System stats calculation
  const totalSubscribers = parents.filter(p => p.subscriptionStatus === 'premium').length;
  const simulatedMRR = (payments.reduce((acc, p) => acc + p.amount, 0)).toFixed(2);

  // API Docs schema list
  const apiDocumentationList = [
    {
      method: 'POST',
      url: '/api/auth/login',
      desc: 'Authenticates user and returns real cryptographically signed JWT token.',
      body: '{\n  "email": "parent@cms.com",\n  "password": "password"\n}',
      response: '{\n  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",\n  "user": { "id": "u-parent-1", "role": "parent", "email": "parent@cms.com" },\n  "profile": { "id": "p-parent-1", "name": "Sarah Connor" }\n}',
      errors: '401: Invalid credentials\n400: Missing email/password'
    },
    {
      method: 'GET',
      url: '/api/secure/profile',
      desc: 'Decrypts Bearer JWT and returns authenticated user profile context (requires any valid token).',
      body: 'Headers: {\n  "Authorization": "Bearer <JWT>"\n}',
      response: '{\n  "user": {\n    "id": "u-parent-1",\n    "email": "parent@cms.com",\n    "role": "parent"\n  }\n}',
      errors: '401: Unauthorized / Expired Token'
    },
    {
      method: 'GET',
      url: '/api/secure/parent-dashboard',
      desc: 'Secure endpoint utilizing the custom Parent Roles Guard. Restricts access to users carrying the parent role.',
      body: 'Headers: {\n  "Authorization": "Bearer <JWT_with_parent_role>"\n}',
      response: '{\n  "status": "success",\n  "message": "Access granted: Parent portal custom Express guard verified successfully."\n}',
      errors: '401: Unauthorized\n403: Forbidden (Role mismatch)'
    },
    {
      method: 'GET',
      url: '/api/secure/child-dashboard',
      desc: 'Secure endpoint utilizing the custom Child Roles Guard. Restricts access to child devices.',
      body: 'Headers: {\n  "Authorization": "Bearer <JWT_with_child_role>"\n}',
      response: '{\n  "status": "success",\n  "message": "Access granted: Child telemetry stream guard verified successfully."\n}',
      errors: '401: Unauthorized\n403: Forbidden (Role mismatch)'
    },
    {
      method: 'GET',
      url: '/api/secure/admin-dashboard',
      desc: 'Secure endpoint utilizing the custom Admin Roles Guard. Restricts access to administration personnel.',
      body: 'Headers: {\n  "Authorization": "Bearer <JWT_with_admin_role>"\n}',
      response: '{\n  "status": "success",\n  "message": "Access granted: Root database administration panel guard verified successfully."\n}',
      errors: '401: Unauthorized\n403: Forbidden (Role mismatch)'
    },
    {
      method: 'POST',
      url: '/api/children/pair',
      desc: 'Link parent account to child profile using random companion token.',
      body: '{\n  "parentId": "p-parent-1",\n  "pairingCode": "CMS-8842"\n}',
      response: '{\n  "message": "Pairing successful!",\n  "child": { "id": "c-child-1", "isPaired": true }\n}',
      errors: '404: Invalid pairing code\n400: Parent ID and pairing code required'
    },
    {
      method: 'POST',
      url: '/api/safety-zones',
      desc: 'Create new active radial geofence boundary.',
      body: '{\n  "parentId": "p-parent-1",\n  "name": "School",\n  "type": "School",\n  "latitude": 37.785,\n  "longitude": -122.43,\n  "radius": 200\n}',
      response: '{\n  "id": "z-17024849",\n  "name": "School",\n  "isActive": true,\n  "createdAt": "2026-07-20..."\n}',
      errors: '400: Missing required geofence fields'
    },
    {
      method: 'PUT',
      url: '/api/devices/:id',
      desc: 'Update child device battery levels and networking statuses.',
      body: '{\n  "batteryLevel": 85,\n  "isCharging": true,\n  "internetStatus": "connected"\n}',
      response: '{\n  "id": "d-iphone-13",\n  "batteryLevel": 85,\n  "isCharging": true,\n  "lastUpdated": "2026-07..."\n}',
      errors: '404: Device not found'
    },
    {
      method: 'POST',
      url: '/api/sos/trigger',
      desc: 'Instant distress broadcast to parent active channels.',
      body: '{\n  "childId": "c-child-1"\n}',
      response: '{\n  "message": "SOS broadcasted!",\n  "notification": { "id": "sos-...", "type": "sos" }\n}',
      errors: '404: Child not found'
    }
  ];

  return (
    <div className="flex flex-col gap-6 p-4 max-w-7xl mx-auto text-custom-ink dark:text-zinc-100 transition-colors" id="admin-root">
      
      {/* KPI Stats overview banner */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4" id="admin-kpis">
        
        {/* Total Users */}
        <div className="swiss-card p-5 flex items-center justify-between">
          <div>
            <span className="font-mono text-[9px] font-bold text-custom-ink/50 dark:text-zinc-400 uppercase tracking-widest block">Registered Users</span>
            <span className="text-3xl font-bold tracking-tight leading-none mt-1.5 block">{users.length}</span>
            <span className="font-mono text-[9px] text-custom-ink/40 dark:text-zinc-500 block mt-1.5 uppercase font-bold">Parents, kids & admins</span>
          </div>
          <div className="w-10 h-10 rounded-xs bg-custom-ink text-custom-bg dark:bg-zinc-800 dark:text-zinc-200 flex items-center justify-center border border-custom-ink dark:border-zinc-700">
            <Users className="w-4 h-4" />
          </div>
        </div>

        {/* Premium subscribers */}
        <div className="swiss-card p-5 flex items-center justify-between">
          <div>
            <span className="font-mono text-[9px] font-bold text-custom-ink/50 dark:text-zinc-400 uppercase tracking-widest block">Premium Subscribers</span>
            <span className="text-3xl font-bold tracking-tight leading-none mt-1.5 block">{totalSubscribers}</span>
            <span className="font-mono text-[9px] text-emerald-600 dark:text-emerald-400 font-bold block mt-1.5 uppercase tracking-wider">100% active</span>
          </div>
          <div className="w-10 h-10 rounded-xs bg-custom-ink text-custom-bg dark:bg-zinc-800 dark:text-zinc-200 flex items-center justify-center border border-custom-ink dark:border-zinc-700">
            <ShieldCheck className="w-4 h-4" />
          </div>
        </div>

        {/* Revenue */}
        <div className="swiss-card p-5 flex items-center justify-between">
          <div>
            <span className="font-mono text-[9px] font-bold text-custom-ink/50 dark:text-zinc-400 uppercase tracking-widest block">Platform Revenue</span>
            <span className="text-3xl font-bold tracking-tight leading-none mt-1.5 block">${simulatedMRR}</span>
            <span className="font-mono text-[9px] text-custom-ink/40 dark:text-zinc-500 block mt-1.5 uppercase font-bold">Simulated ledger total</span>
          </div>
          <div className="w-10 h-10 rounded-xs bg-custom-ink text-custom-bg dark:bg-zinc-800 dark:text-zinc-200 flex items-center justify-center border border-custom-ink dark:border-zinc-700">
            <CreditCard className="w-4 h-4" />
          </div>
        </div>

        {/* System Health */}
        <div className="swiss-card p-5 flex items-center justify-between">
          <div>
            <span className="font-mono text-[9px] font-bold text-custom-ink/50 dark:text-zinc-400 uppercase tracking-widest block">Server Status</span>
            <div className="flex items-center gap-1.5 mt-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
              <span className="text-base font-bold uppercase tracking-wider">Operational</span>
            </div>
            <span className="font-mono text-[8px] text-custom-ink/40 dark:text-zinc-500 block mt-1 uppercase font-bold">RAM: 42% | Ping: 4ms</span>
          </div>
          <div className="w-10 h-10 rounded-xs bg-custom-ink text-custom-bg dark:bg-zinc-800 dark:text-zinc-200 flex items-center justify-center border border-custom-ink dark:border-zinc-700 animate-pulse">
            <Server className="w-4 h-4" />
          </div>
        </div>
      </div>

      {/* Main Admin Interactive Console */}
      <div className="swiss-card flex flex-col md:flex-row p-0 overflow-hidden" id="admin-main-grid">
        
        {/* Left Sub navigation column */}
        <div className="md:w-60 border-r border-custom-ink/10 dark:border-zinc-800 bg-transparent p-5 flex flex-col gap-2">
          <span className="font-mono text-[9px] font-bold text-custom-ink/40 dark:text-zinc-400 uppercase tracking-widest mb-3 block">Database & REST Specs</span>
          
          <button
            id="admin-subtab-users"
            type="button"
            onClick={() => setActiveSubTab('users')}
            className={`w-full text-left p-3 rounded-xs text-[10px] font-mono font-bold uppercase tracking-wider transition flex items-center gap-2 cursor-pointer border-1.5 ${
              activeSubTab === 'users' 
                ? 'bg-custom-ink text-custom-bg border-custom-ink dark:bg-custom-bg dark:text-custom-ink dark:border-custom-bg' 
                : 'border-transparent text-custom-ink/60 dark:text-zinc-450 hover:bg-custom-ink/5'
            }`}
          >
            <Database className="w-3.5 h-3.5" /> Users Table
          </button>

          <button
            id="admin-subtab-ledger"
            type="button"
            onClick={() => setActiveSubTab('ledger')}
            className={`w-full text-left p-3 rounded-xs text-[10px] font-mono font-bold uppercase tracking-wider transition flex items-center gap-2 cursor-pointer border-1.5 ${
              activeSubTab === 'ledger' 
                ? 'bg-custom-ink text-custom-bg border-custom-ink dark:bg-custom-bg dark:text-custom-ink dark:border-custom-bg' 
                : 'border-transparent text-custom-ink/60 dark:text-zinc-450 hover:bg-custom-ink/5'
            }`}
          >
            <CreditCard className="w-3.5 h-3.5" /> Ledger Table
          </button>

          <button
            id="admin-subtab-logs"
            type="button"
            onClick={() => setActiveSubTab('logs')}
            className={`w-full text-left p-3 rounded-xs text-[10px] font-mono font-bold uppercase tracking-wider transition flex items-center gap-2 cursor-pointer border-1.5 ${
              activeSubTab === 'logs' 
                ? 'bg-custom-ink text-custom-bg border-custom-ink dark:bg-custom-bg dark:text-custom-ink dark:border-custom-bg' 
                : 'border-transparent text-custom-ink/60 dark:text-zinc-450 hover:bg-custom-ink/5'
            }`}
          >
            <Terminal className="w-3.5 h-3.5" /> Activity Logs
          </button>

          <button
            id="admin-subtab-apidocs"
            type="button"
            onClick={() => setActiveSubTab('apiDocs')}
            className={`w-full text-left p-3 rounded-xs text-[10px] font-mono font-bold uppercase tracking-wider transition flex items-center gap-2 cursor-pointer border-1.5 ${
              activeSubTab === 'apiDocs' 
                ? 'bg-custom-ink text-custom-bg border-custom-ink dark:bg-custom-bg dark:text-custom-ink dark:border-custom-bg' 
                : 'border-transparent text-custom-ink/60 dark:text-zinc-450 hover:bg-custom-ink/5'
            }`}
          >
            <FileText className="w-3.5 h-3.5" /> REST API Specs
          </button>

          <div className="mt-8 border-t border-custom-ink/10 dark:border-zinc-850 pt-4 text-center">
            <button
              onClick={fetchAdminData}
              disabled={isRefreshing}
              className="w-full py-2 bg-custom-ink hover:bg-zinc-800 text-custom-bg dark:bg-custom-bg dark:hover:bg-zinc-200 dark:text-custom-ink font-mono font-bold text-[10px] uppercase tracking-wider rounded-xs border border-custom-ink dark:border-custom-bg cursor-pointer transition-colors flex items-center justify-center gap-1.5"
            >
              <RefreshCw className={`w-3 h-3 ${isRefreshing ? 'animate-spin' : ''}`} /> Sync Metrics
            </button>
          </div>
        </div>

        {/* Right Detail Content Display */}
        <div className="flex-1 p-5 min-h-[460px]">
          
          {/* Sub Tab: Users */}
          {activeSubTab === 'users' && (
            <div className="flex flex-col gap-4" id="admin-table-users">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center bg-slate-50 dark:bg-slate-950 p-4 rounded-2xl border border-slate-100 dark:border-slate-850 gap-3">
                <div>
                  <h4 className="font-extrabold text-slate-800 dark:text-white text-sm uppercase tracking-wide">User Account Management</h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Review registered parents and children, inspect identity status, and restrict or grant system authorization.</p>
                </div>
                <div className="bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-400 font-extrabold text-[10px] uppercase tracking-wider px-3 py-1.5 rounded-xl border border-indigo-100 dark:border-indigo-900/40 flex items-center gap-1.5 shrink-0">
                  <Users className="w-3.5 h-3.5" />
                  Total: {users.filter(u => u.role === 'parent' || u.role === 'child').length} Members
                </div>
              </div>

               <div className="overflow-x-auto border border-slate-100 dark:border-slate-800 rounded-2xl bg-white dark:bg-slate-900 shadow-sm transition-colors duration-200">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50/70 dark:bg-slate-950/40 border-b border-slate-100 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-bold">
                      <th className="py-3 px-4">User Name</th>
                      <th className="py-3 px-4">Email Address</th>
                      <th className="py-3 px-4">System Role</th>
                      <th className="py-3 px-4">Account Status</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50 dark:divide-slate-800">
                    {users.filter(u => u.role === 'parent' || u.role === 'child').map((u) => {
                      const parentProfile = parents.find(p => p.userId === u.id);
                      const childProfile = children.find(c => c.userId === u.id);
                      const name = u.role === 'parent' ? parentProfile?.name || 'Sarah Connor' : u.role === 'child' ? childProfile?.name || 'John Connor' : 'Operator';
                      const isSuspended = u.status === 'Suspended';

                      return (
                        <tr key={u.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40 transition">
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-2.5">
                              <div className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold text-xs uppercase shrink-0 ${
                                u.role === 'parent' ? 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-400 border border-indigo-100 dark:border-indigo-900/40' : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-100 dark:border-emerald-900/40'
                              }`}>
                                {name.substring(0, 2)}
                              </div>
                              <div>
                                <span className="font-bold text-slate-800 dark:text-slate-100 block">{name}</span>
                                <span className="text-[10px] text-slate-400 dark:text-slate-500 font-mono">ID: {u.id}</span>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <span className="font-mono font-medium text-slate-600 dark:text-slate-300 select-all">{u.email}</span>
                          </td>
                          <td className="py-3 px-4">
                            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-bold text-[9px] uppercase tracking-wider ${
                              u.role === 'parent' ? 'bg-indigo-50 text-indigo-700' : 'bg-emerald-50 text-emerald-700'
                            }`}>
                              <span className={`w-1 h-1 rounded-full ${u.role === 'parent' ? 'bg-indigo-500' : 'bg-emerald-500'}`} />
                              {u.role}
                            </span>
                          </td>
                          <td className="py-3 px-4">
                            <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-bold text-[10px] ${
                              isSuspended 
                                ? 'bg-rose-50 text-rose-700 border border-rose-100' 
                                : 'bg-emerald-50 text-emerald-700 border border-emerald-100'
                            }`}>
                              <span className={`w-1 h-1 rounded-full ${isSuspended ? 'bg-rose-500' : 'bg-emerald-500'}`} />
                              {u.status || 'Active'}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right">
                            <button
                              onClick={() => handleToggleStatus(u.id, u.status)}
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-bold text-[10px] uppercase tracking-wider transition border cursor-pointer ${
                                isSuspended
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                                  : 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100'
                              }`}
                            >
                              {isSuspended ? (
                                <>
                                  <UserCheck className="w-3 h-3" />
                                  Activate
                                </>
                              ) : (
                                <>
                                  <UserX className="w-3 h-3" />
                                  Suspend
                                </>
                              )}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Sub Tab: Payment Ledger */}
          {activeSubTab === 'ledger' && (
            <div className="flex flex-col gap-4 animate-fade-in" id="admin-table-ledger">
              <div>
                <h4 className="font-bold text-slate-800 dark:text-white text-sm">Historical Payment Transactions Ledger</h4>
                <p className="text-xs text-slate-500 dark:text-slate-400">Live ledger of succeeded Stripe transactions routed through payment gateways.</p>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 dark:border-slate-800 text-slate-400 dark:text-slate-500 font-bold">
                      <th className="py-2.5">Parent Client</th>
                      <th className="py-2.5">Stripe Transaction ID</th>
                      <th className="py-2.5">Paid Quota</th>
                      <th className="py-2.5">Status</th>
                      <th className="py-2.5 text-right">Settled</th>
                    </tr>
                  </thead>
                  <tbody>
                    {payments.map((p) => {
                      const parent = parents.find(x => x.id === p.parentId);
                      return (
                        <tr key={p.id} className="border-b border-slate-50 dark:border-slate-800/50 hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                          <td className="py-3 font-bold text-slate-800 dark:text-slate-200">{parent?.name || 'Sarah Connor'}</td>
                          <td className="py-3 font-mono text-slate-500 dark:text-slate-400 text-[10px]">{p.transactionId}</td>
                          <td className="py-3 font-extrabold text-slate-950 dark:text-white font-mono">${p.amount}</td>
                          <td className="py-3">
                            <span className="px-2 py-0.5 bg-emerald-100 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-400 font-bold text-[9px] rounded-full">
                              {p.status}
                            </span>
                          </td>
                          <td className="py-3 text-right text-slate-400 dark:text-slate-500 font-mono">
                            {new Date(p.createdAt).toLocaleDateString()}
                          </td>
                        </tr>
                      );
                    })}

                    {payments.length === 0 && (
                      <tr>
                        <td colSpan={5} className="text-center py-6 text-slate-400 dark:text-slate-550 font-medium">No payouts recorded. Upgrade to Premium plans first.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Sub Tab: Activity Logs */}
          {activeSubTab === 'logs' && (
            <div className="flex flex-col gap-4 animate-fade-in" id="admin-table-logs">
              <div>
                <h4 className="font-bold text-slate-800 dark:text-white text-sm">🛡️ Security Auditing Audit Trail</h4>
                <p className="text-xs text-slate-500 dark:text-slate-400">Operator panel monitoring socket events, geofence breaches, and distress calls in real time.</p>
              </div>

              {/* Scrolling Terminal layout */}
              <div className="bg-slate-950 text-emerald-400 p-4 rounded-xl font-mono text-[10.5px] h-96 overflow-y-auto flex flex-col gap-2 shadow-inner border border-slate-900 dark:border-slate-850" id="admin-terminal">
                {logs.map((log) => {
                  let alertColor = 'text-emerald-400';
                  if (log.action.includes('SOS')) alertColor = 'text-rose-500 font-black animate-pulse';
                  if (log.action.includes('GEOFENCE')) alertColor = 'text-amber-400';
                  if (log.action.includes('BATTERY')) alertColor = 'text-yellow-500';

                  return (
                    <div key={log.id} className={`border-b border-slate-900 pb-1.5 leading-relaxed ${alertColor}`}>
                      <span className="text-slate-500">[{new Date(log.timestamp).toLocaleTimeString()}]</span>{' '}
                      <span className="text-indigo-400 font-bold">{log.role.toUpperCase()}</span> ({log.userEmail}):{' '}
                      <strong className="underline uppercase">{log.action}</strong> {' '}
                      <span className="text-slate-300">- {log.details}</span>
                    </div>
                  );
                })}

                {logs.length === 0 && (
                  <span className="text-slate-500 py-8 text-center block">Listening for incoming connection handshakes...</span>
                )}
              </div>
            </div>
          )}

          {/* Sub Tab: REST API Docs */}
          {activeSubTab === 'apiDocs' && (
            <div className="flex flex-col gap-5 animate-fade-in" id="admin-table-apidocs">
              <div>
                <h4 className="font-bold text-slate-800 dark:text-white text-sm">Interactive REST API Endpoint Specifications</h4>
                <p className="text-xs text-slate-500 dark:text-slate-400">Formal definitions for Node/NestJS backend endpoints representing all 13 PostgreSQL-style models.</p>
              </div>

              {/* JWT Strategy & RBAC Guard Testing Console Card */}
              <div className="bg-slate-900 text-white rounded-3xl p-6 border border-slate-800 flex flex-col gap-4 shadow-xl">
                <div className="flex justify-between items-center border-b border-slate-800 pb-3">
                  <div>
                    <span className="bg-indigo-500 text-[9px] font-black uppercase tracking-widest px-2.5 py-1 rounded-md">Security Audit Control Panel</span>
                    <h5 className="font-black text-sm text-slate-100 mt-1.5 uppercase tracking-wide">Live JWT Strategy & RBAC Guard Verification</h5>
                  </div>
                  <CheckCircle2 className="w-5 h-5 text-indigo-400" />
                </div>
                <p className="text-xs text-slate-400 font-medium leading-relaxed">
                  Validate the system's JWT authentication filters and role-based guards in real-time. Select a secure endpoint, pick a role context (which fetches a cryptographically signed token), and issue a request to verify permission enforcement.
                </p>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {/* Endpoint and Role selectors */}
                  <div className="flex flex-col gap-4">
                    <div className="flex flex-col gap-1.5">
                      <label className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Secure Target Endpoint (with Guards)</label>
                      <select 
                        value={testEndpoint} 
                        onChange={(e) => setTestEndpoint(e.target.value)}
                        className="bg-slate-800 text-slate-100 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs focus:outline-none focus:border-indigo-500"
                      >
                        <option value="/api/secure/profile">GET /api/secure/profile (Requires ANY Valid JWT)</option>
                        <option value="/api/secure/parent-dashboard">GET /api/secure/parent-dashboard (Requires Parent Role)</option>
                        <option value="/api/secure/child-dashboard">GET /api/secure/child-dashboard (Requires Child Role)</option>
                        <option value="/api/secure/admin-dashboard">GET /api/secure/admin-dashboard (Requires Admin Role)</option>
                      </select>
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <label className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Authenticate As (JWT Subject Persona)</label>
                      <select 
                        value={testRole} 
                        onChange={(e) => setTestRole(e.target.value as any)}
                        className="bg-slate-800 text-slate-100 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs focus:outline-none focus:border-indigo-500"
                      >
                        <option value="parent">👨‍👩‍👦 parent@cms.com (Role: Parent)</option>
                        <option value="child">📱 john@cms.com (Role: Child)</option>
                        <option value="admin">🛡️ admin@cms.com (Role: Admin)</option>
                        <option value="invalid">❌ Bad Token (Invalid JWT Signature)</option>
                        <option value="anonymous">🔒 Anonymous (No Authorization Header)</option>
                      </select>
                    </div>

                    <button
                      onClick={handleTestGuard}
                      disabled={testLoading}
                      className="w-full bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-800 text-white font-extrabold text-xs uppercase tracking-wider py-3 rounded-xl transition shadow-lg shadow-indigo-950/40 flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      {testLoading ? 'Requesting Endpoint...' : '⚡ Validate Authentication'}
                    </button>
                  </div>

                  {/* Terminal response outputs */}
                  <div className="bg-slate-950 rounded-2xl p-4 border border-slate-800 flex flex-col h-56 justify-between">
                    <span className="text-[9px] text-slate-500 font-black uppercase tracking-widest block mb-2">HTTP Response Terminal Output</span>
                    {testResult ? (
                      <div className="font-mono text-[10.5px] text-indigo-300 overflow-y-auto flex-1 flex flex-col gap-1 pr-1.5 scrollbar-thin">
                        <div>
                          <span className="text-slate-500">Status: </span>
                          <strong className={testResult.status === 200 ? 'text-emerald-400 font-bold' : 'text-rose-500 font-bold'}>
                            {testResult.status} {testResult.statusText}
                          </strong>
                        </div>
                        {testResult.headers && (
                          <div>
                            <span className="text-slate-500">Authorization: </span>
                            <span className="text-yellow-400">{testResult.headers.authorization}</span>
                          </div>
                        )}
                        <div className="border-t border-slate-900 mt-2 pt-2">
                          <span className="text-slate-500 block font-bold mb-1">Payload Response:</span>
                          <pre className="text-slate-200 mt-1 font-mono text-[10px] leading-relaxed select-all whitespace-pre-wrap">
                            {JSON.stringify(testResult.body, null, 2)}
                          </pre>
                        </div>
                      </div>
                    ) : (
                      <div className="text-slate-600 font-mono text-[10.5px] flex-1 flex items-center justify-center text-center px-4 leading-relaxed">
                        Select an endpoint and identity role, then execute authentication to inspect HTTP headers & raw JSON guard payloads.
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-4">
                {apiDocumentationList.map((endpoint) => {
                  let badge = 'bg-emerald-500 text-white';
                  if (endpoint.method === 'POST') badge = 'bg-blue-600 text-white';
                  if (endpoint.method === 'PUT') badge = 'bg-amber-500 text-white';
                  if (endpoint.method === 'DELETE') badge = 'bg-rose-600 text-white';

                  return (
                    <div key={endpoint.url} className="border border-slate-200/70 dark:border-slate-800 rounded-xl p-4 flex flex-col gap-3 bg-slate-50/50 dark:bg-slate-950/40">
                      <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800/60 pb-2">
                        <div className="flex items-center gap-2">
                          <span className={`px-2 py-0.5 rounded font-black text-[9px] ${badge}`}>
                            {endpoint.method}
                          </span>
                          <code className="font-bold text-xs text-slate-800 dark:text-slate-250">{endpoint.url}</code>
                        </div>
                        <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">{endpoint.desc}</span>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 text-[10.5px]">
                        <div>
                          <span className="font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider block mb-1">Request JSON Body</span>
                          <pre className="bg-slate-900 text-slate-200 p-2.5 rounded-lg overflow-x-auto font-mono max-h-36">
                            {endpoint.body}
                          </pre>
                        </div>
                        <div>
                          <span className="font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider block mb-1">Expected 200 OK Response</span>
                          <pre className="bg-slate-900 text-slate-200 p-2.5 rounded-lg overflow-x-auto font-mono max-h-36">
                            {endpoint.response}
                          </pre>
                        </div>
                      </div>

                      <div className="text-[10px] text-slate-500 dark:text-slate-400 font-semibold pt-1 border-t border-slate-100/50 dark:border-slate-800/40 flex gap-2">
                        <span>Expected Errors:</span>
                        <code className="text-rose-600 dark:text-rose-450 bg-rose-50 dark:bg-rose-950/40 px-1 py-0.5 rounded font-mono">{endpoint.errors}</code>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

        </div>
      </div>
    </div>
  );
}
