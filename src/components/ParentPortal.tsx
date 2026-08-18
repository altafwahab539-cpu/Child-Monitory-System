import React, { useState, useEffect } from 'react';
import { 
  Users, Battery, Wifi, Shield, Sliders, Play, Lock, AlertOctagon, 
  Settings as SettingsIcon, Bell, CreditCard, ChevronRight, MapPin, 
  Sparkles, ShieldAlert, CheckCircle, RefreshCw, Smartphone, Trash2, Plus,
  QrCode, Camera, Laptop, X
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Child, Device, Location, SafetyZone, Notification, Report, Settings, Subscription 
} from '../types/cms';
import MapBox from './MapBox';
import ScreenTimeChart from './ScreenTimeChart';

interface ParentPortalProps {
  parentId: string;
  triggerBeep: () => void;
}

export default function ParentPortal({ parentId, triggerBeep }: ParentPortalProps) {
  const [children, setChildren] = useState<Child[]>([]);
  const [selectedChild, setSelectedChild] = useState<Child | null>(null);
  const [device, setDevice] = useState<Device | null>(null);
  const [location, setLocation] = useState<Location | null>(null);
  const [history, setHistory] = useState<any[]>([]);
  const [zones, setZones] = useState<SafetyZone[]>([]);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [report, setReport] = useState<Report | null>(null);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [subscription, setSubscription] = useState<Subscription | null>(null);

  const [activeTab, setActiveTab] = useState<'live' | 'history' | 'screentime' | 'zones' | 'rules' | 'billing'>('live');
  const [replayIdx, setReplayIdx] = useState(0);
  const [isPolling, setIsPolling] = useState(true);

  // Form states for creating geofence
  const [newZoneName, setNewZoneName] = useState('');
  const [newZoneType, setNewZoneType] = useState<'Home' | 'School' | 'Tuition' | 'Playground' | 'Grandparents' | 'Hospital'>('Playground');
  const [newZoneRadius, setNewZoneRadius] = useState(150);
  const [newZonePreset, setNewZonePreset] = useState<'Dolores' | 'Presidio' | 'TwinPeaks'>('Dolores');

  // Pair kid form
  const [pairCode, setPairCode] = useState('');
  const [pairError, setPairError] = useState('');
  const [pairSuccess, setPairSuccess] = useState('');

  // QR code scanner states
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [scanStatus, setScanStatus] = useState<'idle' | 'scanning' | 'success' | 'error'>('idle');
  const [scannedName, setScannedName] = useState('');
  const [scanError, setScanError] = useState('');
  const [videoStream, setVideoStream] = useState<MediaStream | null>(null);
  const videoRef = React.useRef<HTMLVideoElement | null>(null);

  // Local state for settings to make updates snappier
  const [tempScreenLimit, setTempScreenLimit] = useState<number>(180);

  const safeJson = async (res: Response, url: string) => {
    if (!res.ok) {
      throw new Error(`HTTP error ${res.status} on URL: ${url}`);
    }
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      const text = await res.text();
      throw new Error(`Expected application/json from ${url} but received "${contentType}" (status ${res.status}). Body begins with: ${text.substring(0, 120)}`);
    }
    return res.json();
  };

  // Fetch all parent portal variables
  const fetchParentData = async () => {
    try {
      // Fetch Children
      const resKids = await fetch('/api/children');
      const kids: Child[] = await safeJson(resKids, '/api/children');
      const parentKids = kids.filter(c => c.parentId === parentId || !c.isPaired); // Show paired and un-paired for demo pairing
      setChildren(parentKids);

      let currentKid = selectedChild;
      if (!currentKid && parentKids.length > 0) {
        const paired = parentKids.find(c => c.isPaired && c.parentId === parentId);
        if (paired) {
          setSelectedChild(paired);
          currentKid = paired;
        }
      }

      if (currentKid) {
        // Fetch Device
        const resDev = await fetch(`/api/devices`);
        const devs: Device[] = await safeJson(resDev, '/api/devices');
        const kidDev = devs.find(d => d.childId === currentKid!.id);
        if (kidDev) setDevice(kidDev);

        // Fetch Location
        if (kidDev) {
          const resLoc = await fetch(`/api/locations/device/${kidDev.id}`);
          if (resLoc.ok) {
            const loc: Location = await safeJson(resLoc, `/api/locations/device/${kidDev.id}`);
            setLocation(loc);
          }
        }

        // Fetch History
        if (kidDev) {
          const resHist = await fetch(`/api/location-history?deviceId=${kidDev.id}`);
          const hist = await safeJson(resHist, `/api/location-history?deviceId=${kidDev.id}`);
          setHistory(hist);
        }

        // Fetch Safety Zones
        const resZones = await fetch('/api/safety-zones');
        const allZones: SafetyZone[] = await safeJson(resZones, '/api/safety-zones');
        const parentZones = allZones.filter(z => z.parentId === parentId);
        setZones(parentZones);

        // Fetch Settings
        const resSettings = await fetch(`/api/settings/parent/${parentId}`);
        if (resSettings.ok) {
          const set: Settings = await safeJson(resSettings, `/api/settings/parent/${parentId}`);
          setSettings(set);
        }

        // Fetch Reports
        const resReports = await fetch(`/api/reports/child/${currentKid.id}`);
        const reports: Report[] = await safeJson(resReports, `/api/reports/child/${currentKid.id}`);
        if (reports.length > 0) setReport(reports[0]);

        // Fetch Subscriptions
        const resSubs = await fetch('/api/subscriptions');
        const subs: Subscription[] = await safeJson(resSubs, '/api/subscriptions');
        const sub = subs.find(s => s.parentId === parentId);
        if (sub) setSubscription(sub);
      }

      // Fetch Notifications
      const resNotifs = await fetch('/api/notifications');
      const notifs: Notification[] = await safeJson(resNotifs, '/api/notifications');
      const parentNotifs = notifs.filter(n => n.parentId === parentId);
      
      // Check for new notifications to trigger a sound alert!
      if (parentNotifs.length > notifications.length) {
        const hasUnreadCritical = parentNotifs.slice(0, parentNotifs.length - notifications.length).some(n => !n.isRead && (n.type === 'sos' || n.type === 'battery_low'));
        if (hasUnreadCritical) {
          triggerBeep();
        }
      }
      setNotifications(parentNotifs);

    } catch (e: any) {
      const msg = e?.message || String(e);
      if (msg.includes('fetch') || msg.includes('HTTP error') || msg.includes('Failed to fetch') || msg.includes('401') || msg.includes('404')) {
        console.warn('Parent portal telemetry poll skipped (transient state):', msg);
      } else {
        console.error('Error polling parent portal stats:', e);
      }
    }
  };

  // Poll database every 1.5 seconds for instant updates
  useEffect(() => {
    fetchParentData();
    let interval: any = null;
    if (isPolling) {
      interval = setInterval(fetchParentData, 1500);
    }
    return () => clearInterval(interval);
  }, [selectedChild, parentId, isPolling, notifications.length]);

  // Webcam video stream handling
  useEffect(() => {
    let currentStream: MediaStream | null = null;
    if (isScannerOpen) {
      navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })
        .then(stream => {
          currentStream = stream;
          setVideoStream(stream);
          if (videoRef.current) {
            videoRef.current.srcObject = stream;
          }
        })
        .catch(err => {
          console.warn("Webcam blocked or unavailable in container. Relying on high-fidelity visual simulator:", err);
          setVideoStream(null);
        });
    } else {
      if (videoStream) {
        videoStream.getTracks().forEach(track => track.stop());
        setVideoStream(null);
      }
    }
    return () => {
      if (currentStream) {
        currentStream.getTracks().forEach(track => track.stop());
      }
    };
  }, [isScannerOpen]);

  // Handle simulation of QR code capture
  const handleSimulateScan = async (code: string, name: string) => {
    setScanStatus('scanning');
    setScanError('');
    
    // Simulate scanner delay for realism
    setTimeout(async () => {
      try {
        const res = await fetch('/api/children/pair', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ parentId, pairingCode: code })
        });

        if (!res.ok) {
          const err = await res.json();
          setScanStatus('error');
          setScanError(err.error || 'Pairing rejected');
        } else {
          setScanStatus('success');
          setScannedName(name);
          triggerBeep();
          
          // Close scanner, reset states and fetch parent data
          setTimeout(() => {
            setIsScannerOpen(false);
            setScanStatus('idle');
            fetchParentData();
          }, 2000);
        }
      } catch (err) {
        setScanStatus('error');
        setScanError('Connection timeout');
      }
    }, 1500);
  };

  // Handle setting screen limits
  const updateScreenLimit = async (mins: number) => {
    if (!settings) return;
    try {
      const updated = { ...settings, screenTimeLimitMins: mins };
      const res = await fetch(`/api/settings/${settings.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updated)
      });
      if (res.ok) {
        const saved = await res.json();
        setSettings(saved);
      }
    } catch (e) {
      console.error(e);
    }
  };

  // Toggle app block state
  const toggleAppBlock = async (appName: string) => {
    if (!settings) return;
    try {
      const updatedRules = settings.appBlockRules.map(r => {
        if (r.appName === appName) {
          return { ...r, isBlocked: !r.isBlocked };
        }
        return r;
      });

      // If app rules didn't contain this app yet, add it
      if (!updatedRules.some(r => r.appName === appName)) {
        updatedRules.push({ appName, isBlocked: true });
      }

      const updated = { ...settings, appBlockRules: updatedRules };
      const res = await fetch(`/api/settings/${settings.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updated)
      });
      if (res.ok) {
        const saved = await res.json();
        setSettings(saved);
      }
    } catch (e) {
      console.error(e);
    }
  };

  // Add a custom safety zone
  const handleAddZone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newZoneName) return;

    let latitude = 37.7749;
    let longitude = -122.4194;

    // Use presets to set location coordinates
    if (newZonePreset === 'Dolores') {
      latitude = 37.7600;
      longitude = -122.4150;
    } else if (newZonePreset === 'Presidio') {
      latitude = 37.7983;
      longitude = -122.4661;
    } else if (newZonePreset === 'TwinPeaks') {
      latitude = 37.7544;
      longitude = -122.4477;
    }

    try {
      const res = await fetch('/api/safety-zones', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          parentId,
          name: newZoneName,
          type: newZoneType,
          latitude,
          longitude,
          radius: newZoneRadius
        })
      });

      if (res.ok) {
        const created = await res.json();
        setZones([...zones, created]);
        setNewZoneName('');
        // Alert sound confirmation
        triggerBeep();
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Delete Safety zone
  const handleDeleteZone = async (id: string) => {
    try {
      const res = await fetch(`/api/safety-zones/${id}`, { method: 'DELETE' });
      if (res.ok) {
        setZones(zones.filter(z => z.id !== id));
      }
    } catch (e) {
      console.error(e);
    }
  };

  // Pair a new Child device
  const handlePairChild = async (e: React.FormEvent) => {
    e.preventDefault();
    setPairError('');
    setPairSuccess('');

    if (!pairCode) {
      setPairError('Enter a valid pairing token');
      return;
    }

    try {
      const res = await fetch('/api/children/pair', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ parentId, pairingCode: pairCode })
      });

      if (!res.ok) {
        const err = await res.json();
        setPairError(err.error || 'Pairing failed');
      } else {
        const body = await res.json();
        setPairSuccess(`Paired with ${body.child.name}!`);
        setPairCode('');
        fetchParentData();
      }
    } catch (err) {
      setPairError('Connection timeout');
    }
  };

  // Mark all notifications as read
  const markAllNotificationsRead = async () => {
    try {
      const res = await fetch('/api/notifications/read-all', { method: 'PUT' });
      if (res.ok) {
        setNotifications(notifications.map(n => ({ ...n, isRead: true })));
      }
    } catch (e) {
      console.error(e);
    }
  };

  // Upgrade Plan
  const handleUpgradeSubscription = async (plan: 'Pro Monthly' | 'Family Annual') => {
    try {
      const res = await fetch('/api/subscriptions/upgrade', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ parentId, planName: plan })
      });
      if (res.ok) {
        const data = await res.json();
        setSubscription(data.subscription);
        triggerBeep();
      }
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 p-4 max-w-7xl mx-auto text-custom-ink dark:text-zinc-100 transition-colors" id="parent-portal-container">
      
      {/* 1. SIDEBAR - CHILDREN SELECTION & PAIRING PANEL */}
      <div className="xl:col-span-3 flex flex-col gap-6" id="parent-sidebar">
        {/* Child Selector */}
        <div className="swiss-card p-5">
          <div className="flex justify-between items-center mb-4">
            <h4 className="font-mono text-[10px] font-bold uppercase tracking-wider text-custom-ink dark:text-zinc-200">
              <span className="opacity-50">[01]</span> Family Members
            </h4>
            <span className="font-mono text-[10px] text-emerald-600 dark:text-emerald-400 font-bold uppercase flex items-center gap-1 animate-pulse">
              ● LIVE
            </span>
          </div>

          <div className="flex flex-col gap-3">
            {children.filter(c => c.isPaired).map(kid => {
              const isActive = selectedChild?.id === kid.id;
              return (
                <button
                  key={kid.id}
                  id={`child-btn-${kid.id}`}
                  onClick={() => setSelectedChild(kid)}
                  className={`w-full text-left p-4 rounded-xs border-1.5 transition-all flex flex-col gap-2.5 cursor-pointer ${
                    isActive 
                      ? 'bg-custom-ink text-custom-bg border-custom-ink dark:bg-custom-bg dark:text-custom-ink dark:border-custom-bg shadow-sm' 
                      : 'bg-transparent border-custom-ink/15 dark:border-zinc-800 hover:border-custom-ink hover:bg-custom-ink/5 dark:hover:bg-zinc-800/40 text-custom-ink dark:text-zinc-300'
                  }`}
                >
                  <div className="flex justify-between items-center w-full">
                    <div className={`w-10 h-10 flex items-center justify-center font-display font-extrabold text-sm rounded-xs border transition-colors ${
                      isActive 
                        ? 'bg-custom-bg text-custom-ink border-custom-bg dark:bg-custom-ink dark:text-custom-bg dark:border-custom-ink' 
                        : 'bg-custom-ink text-custom-bg dark:bg-zinc-800 dark:text-zinc-150 border-custom-ink dark:border-zinc-700'
                    }`}>
                      {kid.name.split(' ').map(n => n[0]).join('')}
                    </div>
                    <span className={`font-mono text-[9px] font-bold uppercase tracking-wider ${
                      isActive ? 'text-emerald-400' : 'text-emerald-600 dark:text-emerald-400'
                    }`}>
                      Online
                    </span>
                  </div>
                  <div>
                    <h2 className="text-base font-bold tracking-tight">{kid.name}</h2>
                    <p className={`font-mono text-[9px] uppercase tracking-wider ${
                      isActive ? 'text-custom-bg/65 dark:text-custom-ink/65' : 'text-custom-ink/50 dark:text-zinc-500'
                    }`}>ID: {kid.pairingCode}</p>
                  </div>
                </button>
              );
            })}

            {children.filter(c => c.isPaired).length === 0 && (
              <p className="font-mono text-[10px] text-custom-ink/50 dark:text-zinc-500 py-4 text-center">[ No children paired ]</p>
            )}
          </div>
        </div>

        {/* Dynamic pairing Form */}
        <div className="swiss-card p-5">
          <h4 className="font-mono text-[10px] font-bold uppercase tracking-wider text-custom-ink dark:text-zinc-200 mb-3">
            <span className="opacity-50">[02]</span> New Device
          </h4>
          <p className="font-mono text-[10px] text-custom-ink/60 dark:text-zinc-400 mb-3 leading-relaxed">
            Point camera at sim QR or enter code:
          </p>

          <form onSubmit={handlePairChild} className="flex flex-col gap-2.5" id="pairing-form">
            <div className="flex gap-2">
              <input
                type="text"
                id="pairing-code-input"
                placeholder="CMS-1234"
                value={pairCode}
                onChange={(e) => setPairCode(e.target.value)}
                className="flex-1 min-w-0 px-3 py-2 bg-transparent border border-custom-ink/20 dark:border-zinc-800 focus:border-custom-ink dark:focus:border-zinc-600 rounded-xs text-xs font-mono uppercase tracking-wider focus:outline-none text-custom-ink dark:text-zinc-100"
              />
              <button
                type="button"
                onClick={() => {
                  setIsScannerOpen(true);
                  setScanStatus('scanning');
                  setScannedName('');
                  setScanError('');
                }}
                className="bg-custom-ink text-custom-bg dark:bg-zinc-800 dark:text-zinc-200 hover:opacity-90 px-3 rounded-xs text-[10px] font-mono uppercase tracking-wider font-bold transition flex items-center justify-center gap-1 cursor-pointer"
              >
                <QrCode className="w-3.5 h-3.5" />
                Scan
              </button>
            </div>
            {pairError && <p className="font-mono text-[10px] text-rose-600 font-bold">{pairError}</p>}
            {pairSuccess && <p className="font-mono text-[10px] text-emerald-600 font-bold">{pairSuccess}</p>}
            <button
              type="submit"
              id="pair-submit-btn"
              className="w-full py-2.5 bg-custom-ink hover:bg-zinc-800 text-custom-bg dark:bg-custom-bg dark:hover:bg-zinc-200 dark:text-custom-ink font-mono font-bold text-[10px] uppercase tracking-widest rounded-xs border border-custom-ink dark:border-custom-bg cursor-pointer transition-colors"
            >
              PAIR DEVICE
            </button>
          </form>
        </div>

        {/* Telemetry diagnostics */}
        {selectedChild && device && (
          <div className="swiss-card p-5 flex flex-col gap-3">
            <h4 className="font-mono text-[10px] font-bold uppercase tracking-wider text-custom-ink dark:text-zinc-200 border-b border-custom-ink/10 dark:border-zinc-800 pb-2 flex justify-between items-center">
              <span><span className="opacity-50">[03]</span> Telemetry</span>
              <button onClick={fetchParentData} className="text-custom-accent dark:text-indigo-400 hover:underline flex items-center gap-0.5 font-bold cursor-pointer font-mono text-[9px] uppercase tracking-wider">
                <RefreshCw className="w-2.5 h-2.5" /> Refresh
              </button>
            </h4>

            <div className="flex flex-col gap-2 font-mono text-[11px] text-custom-ink/70 dark:text-zinc-400">
              {/* Battery */}
              <div className="flex justify-between items-center">
                <span>Battery</span>
                <span className={`font-bold flex items-center gap-1 ${device.batteryLevel < 20 ? 'text-rose-600 animate-pulse' : 'text-custom-ink dark:text-zinc-200'}`}>
                  {Math.floor(device.batteryLevel)}%
                  {device.isCharging && <span className="text-[9px] bg-emerald-500 text-white font-bold px-1 rounded-xs uppercase">Chg</span>}
                </span>
              </div>

              {/* Battery Temp */}
              <div className="flex justify-between items-center">
                <span>Core Temp</span>
                <span className="font-bold text-custom-ink dark:text-zinc-200">{device.batteryTemp.toFixed(1)}°C</span>
              </div>

              {/* Health */}
              <div className="flex justify-between items-center">
                <span>Battery Health</span>
                <span className="font-bold text-emerald-600 dark:text-emerald-400">{device.batteryHealth}</span>
              </div>

              {/* WiFi */}
              <div className="flex justify-between items-center">
                <span>WiFi</span>
                <span className="font-bold text-custom-ink dark:text-zinc-200 max-w-[120px] truncate" title={device.wifiName}>
                  {device.wifiName}
                </span>
              </div>

              {/* Status */}
              <div className="flex justify-between items-center">
                <span>Network Link</span>
                <span className={`font-bold uppercase text-[9px] px-1 rounded-xs ${device.internetStatus === 'connected' ? 'bg-emerald-500 text-white' : 'bg-rose-500 text-white'}`}>
                  {device.internetStatus}
                </span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 2. MAIN HUB CONTENT PANEL */}
      <div className="xl:col-span-6 flex flex-col gap-6" id="parent-main-hub">
        
        {/* Navigation Tabs */}
        <div className="flex border-1.5 border-custom-ink dark:border-zinc-800 p-1 bg-custom-bg dark:bg-zinc-950 overflow-x-auto gap-1 rounded-xs" id="parent-tabs">
          <button
            id="parent-tab-live"
            onClick={() => setActiveTab('live')}
            className={`flex items-center gap-1.5 px-4 py-2 font-mono text-[10px] uppercase tracking-wider transition-all whitespace-nowrap cursor-pointer rounded-xs font-bold ${
              activeTab === 'live' ? 'bg-custom-accent text-white' : 'text-custom-ink/65 dark:text-zinc-400 hover:text-custom-ink hover:bg-custom-ink/5 dark:hover:bg-zinc-900/60'
            }`}
          >
            <MapPin className="w-3.5 h-3.5" /> Live Map
          </button>
          <button
            id="parent-tab-history"
            onClick={() => setActiveTab('history')}
            className={`flex items-center gap-1.5 px-4 py-2 font-mono text-[10px] uppercase tracking-wider transition-all whitespace-nowrap cursor-pointer rounded-xs font-bold ${
              activeTab === 'history' ? 'bg-custom-accent text-white' : 'text-custom-ink/65 dark:text-zinc-400 hover:text-custom-ink hover:bg-custom-ink/5 dark:hover:bg-zinc-900/60'
            }`}
          >
            <Play className="w-3.5 h-3.5" /> History Playback
          </button>
          <button
            id="parent-tab-screentime"
            onClick={() => setActiveTab('screentime')}
            className={`flex items-center gap-1.5 px-4 py-2 font-mono text-[10px] uppercase tracking-wider transition-all whitespace-nowrap cursor-pointer rounded-xs font-bold ${
              activeTab === 'screentime' ? 'bg-custom-accent text-white' : 'text-custom-ink/65 dark:text-zinc-400 hover:text-custom-ink hover:bg-custom-ink/5 dark:hover:bg-zinc-900/60'
            }`}
          >
            <Sliders className="w-3.5 h-3.5" /> Screen Reports
          </button>
          <button
            id="parent-tab-zones"
            onClick={() => setActiveTab('zones')}
            className={`flex items-center gap-1.5 px-4 py-2 font-mono text-[10px] uppercase tracking-wider transition-all whitespace-nowrap cursor-pointer rounded-xs font-bold ${
              activeTab === 'zones' ? 'bg-custom-accent text-white' : 'text-custom-ink/65 dark:text-zinc-400 hover:text-custom-ink hover:bg-custom-ink/5 dark:hover:bg-zinc-900/60'
            }`}
          >
            <Shield className="w-3.5 h-3.5" /> Safety Zones
          </button>
          <button
            id="parent-tab-rules"
            onClick={() => setActiveTab('rules')}
            className={`flex items-center gap-1.5 px-4 py-2 font-mono text-[10px] uppercase tracking-wider transition-all whitespace-nowrap cursor-pointer rounded-xs font-bold ${
              activeTab === 'rules' ? 'bg-custom-accent text-white' : 'text-custom-ink/65 dark:text-zinc-400 hover:text-custom-ink hover:bg-custom-ink/5 dark:hover:bg-zinc-900/60'
            }`}
          >
            <Lock className="w-3.5 h-3.5" /> App Control
          </button>
          <button
            id="parent-tab-billing"
            onClick={() => setActiveTab('billing')}
            className={`flex items-center gap-1.5 px-4 py-2 font-mono text-[10px] uppercase tracking-wider transition-all whitespace-nowrap cursor-pointer rounded-xs font-bold ${
              activeTab === 'billing' ? 'bg-custom-accent text-white' : 'text-custom-ink/65 dark:text-zinc-400 hover:text-custom-ink hover:bg-custom-ink/5 dark:hover:bg-zinc-900/60'
            }`}
          >
            <CreditCard className="w-3.5 h-3.5" /> Billing
          </button>
        </div>

        {/* Tab content rendering */}
        <div id="parent-tab-content">
          {activeTab === 'live' && (
            <div className="flex flex-col gap-4">
              <div className="flex justify-between items-center bg-indigo-50 dark:bg-indigo-950/20 border border-indigo-100/50 dark:border-indigo-900/40 p-3 rounded-xl">
                <p className="text-xs text-indigo-800 dark:text-indigo-300 leading-relaxed">
                  <span className="font-bold">🛰️ Live Tracking Active:</span> Simulating active kid movement coordinates in San Francisco. Geofence checks automatically evaluate distance on every loop.
                </p>
                <button 
                  type="button"
                  onClick={() => setIsPolling(!isPolling)}
                  className={`px-3 py-1 rounded text-[10px] font-bold cursor-pointer ${isPolling ? 'bg-emerald-500 text-white' : 'bg-slate-300 dark:bg-slate-800 text-slate-700 dark:text-slate-300'}`}
                >
                  {isPolling ? 'POLLING LIVE' : 'PAUSED'}
                </button>
              </div>
              <MapBox currentLocation={location} safetyZones={zones} history={[]} />
            </div>
          )}

          {activeTab === 'history' && (
            <div className="flex flex-col gap-4">
              <div className="bg-slate-50 dark:bg-slate-950 p-3.5 border border-slate-100 dark:border-slate-850 rounded-xl text-xs text-slate-600 dark:text-slate-400">
                <span className="font-bold text-slate-800 dark:text-slate-200 block mb-1">Route replay mode:</span> Use the slider on the timeline to scrub and review location history coordinate points, speeds, and times recorded during John Connor's transit.
              </div>
              <MapBox 
                currentLocation={location} 
                safetyZones={zones} 
                history={history} 
                isReplaying={true} 
                replayIndex={replayIdx} 
                onSetReplayIndex={setReplayIdx} 
              />
            </div>
          )}

          {activeTab === 'screentime' && (
            <ScreenTimeChart report={report} limitMins={settings?.screenTimeLimitMins || 180} />
          )}

          {activeTab === 'zones' && (
            <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-850 rounded-2xl shadow-sm p-5 flex flex-col gap-6">
              <div>
                <h3 className="font-bold text-slate-800 dark:text-white text-base">🛡️ Safety Geofences</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">Define spatial parameters to automatically trigger text alarms when the child exits safe zones.</p>
              </div>

              {/* Add Zone form */}
              <form onSubmit={handleAddZone} className="p-4 bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-850 rounded-xl flex flex-col sm:grid sm:grid-cols-12 gap-4 items-end" id="add-zone-form">
                <div className="sm:col-span-4 flex flex-col gap-1 w-full">
                  <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Zone Label</label>
                  <input
                    type="text"
                    id="zone-name-input"
                    placeholder="e.g. Grandparents House"
                    value={newZoneName}
                    onChange={(e) => setNewZoneName(e.target.value)}
                    className="px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-850 dark:text-slate-100 rounded-lg text-xs w-full focus:outline-none focus:border-indigo-500 font-semibold"
                    required
                  />
                </div>

                <div className="sm:col-span-3 flex flex-col gap-1 w-full">
                  <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Type</label>
                  <select
                    id="zone-type-select"
                    value={newZoneType}
                    onChange={(e: any) => setNewZoneType(e.target.value)}
                    className="px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-850 dark:text-slate-100 rounded-lg text-xs w-full font-semibold focus:outline-none focus:border-indigo-500"
                  >
                    <option value="Home" className="dark:bg-slate-900 dark:text-white">Home</option>
                    <option value="School" className="dark:bg-slate-900 dark:text-white">School</option>
                    <option value="Tuition" className="dark:bg-slate-900 dark:text-white">Tuition</option>
                    <option value="Playground" className="dark:bg-slate-900 dark:text-white">Playground</option>
                    <option value="Grandparents" className="dark:bg-slate-900 dark:text-white">Grandparents</option>
                    <option value="Hospital" className="dark:bg-slate-900 dark:text-white">Hospital</option>
                  </select>
                </div>

                <div className="sm:col-span-3 flex flex-col gap-1 w-full">
                  <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Geo-Preset</label>
                  <select
                    id="zone-preset-select"
                    value={newZonePreset}
                    onChange={(e: any) => setNewZonePreset(e.target.value)}
                    className="px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-850 dark:text-slate-100 rounded-lg text-xs w-full font-semibold focus:outline-none"
                  >
                    <option value="Dolores" className="dark:bg-slate-900 dark:text-white">Dolores Park</option>
                    <option value="Presidio" className="dark:bg-slate-900 dark:text-white">Presidio Park</option>
                    <option value="TwinPeaks" className="dark:bg-slate-900 dark:text-white">Twin Peaks</option>
                  </select>
                </div>

                <div className="sm:col-span-2 w-full">
                  <button
                    type="submit"
                    id="add-zone-submit"
                    className="w-full py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-lg flex items-center justify-center gap-1 shadow-sm transition cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Save
                  </button>
                </div>
              </form>

              {/* Safety Zone list */}
              <div className="flex flex-col gap-3">
                <span className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Active Geofences</span>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {zones.map(zone => (
                    <div key={zone.id} className="p-3 bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-slate-800 rounded-xl flex items-center justify-between shadow-sm hover:border-slate-300 dark:hover:border-slate-700 transition-all">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-full bg-indigo-100 dark:bg-indigo-950/45 flex items-center justify-center text-sm">
                          {zone.type === 'School' ? '🏫' : zone.type === 'Home' ? '🏠' : zone.type === 'Playground' ? '🎠' : '📍'}
                        </div>
                        <div>
                          <span className="font-bold text-slate-800 dark:text-slate-205 text-xs block">{zone.name}</span>
                          <span className="text-[10px] font-mono text-slate-400 dark:text-slate-500">Radius: {zone.radius}m | SF</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteZone(zone.id)}
                        className="p-1.5 text-slate-400 hover:text-rose-600 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'rules' && settings && (
            <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-850 rounded-2xl shadow-sm p-5 flex flex-col gap-6" id="parent-app-limits">
              <div>
                <h3 className="font-bold text-slate-800 dark:text-white text-base">🔒 App Control & Limits</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">Manage digital safety rules. Block malicious apps and impose strict screen limit bounds.</p>
              </div>

              {/* Limit Slider */}
              <div className="p-4 bg-slate-50 dark:bg-slate-950 rounded-xl border border-slate-100 dark:border-slate-850 flex flex-col gap-2">
                <div className="flex justify-between items-center text-xs">
                  <span className="font-bold text-slate-700 dark:text-slate-300">Daily Global Screen Time Maximum</span>
                  <span className="font-extrabold text-indigo-600 dark:text-indigo-400 font-mono bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 px-2.5 py-0.5 rounded shadow-sm">
                    {settings.screenTimeLimitMins} mins ({Math.floor(settings.screenTimeLimitMins / 60)}h)
                  </span>
                </div>
                <input
                  type="range"
                  min="60"
                  max="360"
                  step="15"
                  value={settings.screenTimeLimitMins}
                  onChange={(e) => updateScreenLimit(parseInt(e.target.value))}
                  className="w-full accent-indigo-600 h-1.5 bg-slate-200 dark:bg-slate-800 rounded-lg cursor-pointer mt-1"
                />
                <span className="text-[10px] text-slate-400 dark:text-slate-500 mt-0.5">Applies globally across all matched device screens. Device auto-locks on breach.</span>
              </div>

              {/* App Block Table */}
              <div className="flex flex-col gap-3">
                <span className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Blocked & Controlled Apps</span>
                <div className="flex flex-col gap-2.5">
                  {[
                    { name: 'Roblox', category: 'Gaming', dName: 'Roblox Client' },
                    { name: 'TikTok', category: 'Social Media', dName: 'TikTok' },
                    { name: 'Instagram', category: 'Social Media', dName: 'Instagram App' },
                    { name: 'Duolingo', category: 'Educational', dName: 'Duolingo' },
                    { name: 'Minecraft', category: 'Gaming', dName: 'Minecraft PE' }
                  ].map((appItem) => {
                    const rule = settings.appBlockRules.find(r => r.appName === appItem.name);
                    const isBlocked = rule ? rule.isBlocked : false;
                    return (
                      <div key={appItem.name} className="p-3 border border-slate-100 dark:border-slate-800 hover:border-slate-200/80 rounded-xl flex items-center justify-between transition-all bg-white dark:bg-slate-900 shadow-sm">
                        <div>
                          <span className="font-bold text-slate-800 dark:text-slate-200 text-xs block">{appItem.name}</span>
                          <span className="text-[10px] text-slate-400 dark:text-slate-505 font-medium">{appItem.category}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => toggleAppBlock(appItem.name)}
                          id={`toggle-block-${appItem.name.toLowerCase()}`}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                            isBlocked 
                              ? 'bg-rose-100 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400 hover:bg-rose-200 dark:hover:bg-rose-900/30' 
                              : 'bg-emerald-100 dark:bg-emerald-950/40 text-emerald-850 dark:text-emerald-400 hover:bg-emerald-200 dark:hover:bg-emerald-900/30'
                          }`}
                        >
                          {isBlocked ? 'Blocked 🚫' : 'Allowed ✅'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'billing' && (
            <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-850 rounded-2xl shadow-sm p-5 flex flex-col gap-6" id="billing-view">
              <div>
                <h3 className="font-bold text-slate-800 dark:text-white text-base">💳 Subscription & Payments</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">Configure your safety plan tiers and inspect historical billing ledgers.</p>
              </div>

              {subscription ? (
                <div className="p-4 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 text-white relative overflow-hidden shadow">
                  <div className="absolute right-4 top-4 opacity-10">
                    <Sparkles className="w-24 h-24" />
                  </div>
                  <div>
                    <span className="bg-white/20 text-white text-[10px] font-bold tracking-widest uppercase px-2.5 py-1 rounded-full border border-white/10">
                      {subscription.planName} Tier
                    </span>
                    <h4 className="text-2xl font-black tracking-tight mt-3">PRO ACCOUNT ACTIVE</h4>
                    <p className="text-xs text-indigo-100 mt-1">Premium telemetry reports, endless safety zones, and rapid GPS refreshes enabled.</p>
                  </div>
                  <div className="mt-5 border-t border-white/20 pt-3 flex justify-between items-center text-xs">
                    <span>Stripe ID: <code className="font-mono bg-black/10 px-1 py-0.5 rounded text-white/90">cus_Q8r9sX</code></span>
                    <span>Renewal Period: <strong className="font-bold">{new Date(subscription.currentPeriodEnd).toLocaleDateString()}</strong></span>
                  </div>
                </div>
              ) : (
                <div className="p-4 rounded-xl border border-dashed border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-center text-slate-500 dark:text-slate-400">
                  No subscription detected. Loading tier...
                </div>
              )}

              {/* Plans Comparison */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 border border-slate-100 dark:border-slate-800 rounded-xl hover:border-slate-200 dark:hover:border-slate-750 bg-white dark:bg-slate-900 shadow-sm flex flex-col justify-between">
                  <div>
                    <h5 className="font-bold text-slate-800 dark:text-slate-250 text-xs uppercase tracking-wider">Pro Monthly Plan</h5>
                    <span className="text-xl font-extrabold text-slate-900 dark:text-white block mt-1">$9.99/mo</span>
                    <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-2 leading-relaxed">
                      All geofences, real-time diagnostic reporting, app blocker systems, SOS backup lists, and 4s map updates.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleUpgradeSubscription('Pro Monthly')}
                    className="w-full mt-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl shadow transition cursor-pointer"
                  >
                    Activate Pro Monthly ($9.99)
                  </button>
                </div>

                <div className="p-4 border-2 border-indigo-600 rounded-xl relative overflow-hidden bg-white dark:bg-slate-900 shadow flex flex-col justify-between">
                  <div className="absolute right-0 top-0 bg-indigo-600 text-white text-[9px] font-black px-3 py-1 uppercase tracking-widest rounded-bl-xl">
                    BEST VALUE
                  </div>
                  <div>
                    <h5 className="font-bold text-indigo-600 dark:text-indigo-400 text-xs uppercase tracking-wider">Family Annual Saver</h5>
                    <span className="text-xl font-extrabold text-slate-900 dark:text-white block mt-1">$99.99/yr</span>
                    <p className="text-[11px] text-slate-400 dark:text-slate-505 mt-2 leading-relaxed">
                      Saves 20%! Support for up to 5 child devices, multi-admin settings, long-term historical records, custom maps.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleUpgradeSubscription('Family Annual')}
                    className="w-full mt-4 py-2 bg-gradient-to-r from-indigo-600 to-indigo-800 hover:from-indigo-750 text-white font-bold text-xs rounded-xl shadow transition cursor-pointer"
                  >
                    Activate Premium Annual ($99.99)
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 3. RIGHT SIDEBAR - NOTIFICATIONS AND ALERTS STREAM */}
      <div className="xl:col-span-3 flex flex-col gap-6" id="parent-notifs-panel">
        <div className="swiss-card p-4 flex flex-col gap-3 max-h-[500px] overflow-hidden">
          <div className="flex justify-between items-center border-b border-custom-ink/10 dark:border-zinc-800 pb-2">
            <h4 className="font-mono text-[10px] font-bold uppercase tracking-wider text-custom-ink dark:text-zinc-200">
              <span className="opacity-50">[04]</span> Alerts Stream
            </h4>
            <button
              type="button"
              onClick={markAllNotificationsRead}
              className="font-mono text-[9px] text-custom-accent dark:text-indigo-400 hover:underline font-bold cursor-pointer uppercase tracking-wider"
            >
              Clear Badges
            </button>
          </div>

          <div className="flex flex-col gap-2 overflow-y-auto pr-1 h-96">
            {notifications.map((notif) => {
              let titleColor = 'text-custom-ink dark:text-zinc-100';
              if (notif.type === 'sos') titleColor = 'text-rose-600 dark:text-rose-450 font-black animate-pulse';
              if (notif.type === 'battery_low') titleColor = 'text-amber-600 dark:text-amber-450';

              return (
                <div
                  key={notif.id}
                  className={`p-3 rounded-xs border-b border-custom-ink/5 dark:border-zinc-900 text-xs flex flex-col gap-1 transition ${
                    !notif.isRead ? 'bg-custom-accent/5' : 'bg-transparent'
                  }`}
                >
                  <div className="flex justify-between items-start gap-1">
                    <span className={`font-bold text-xs uppercase tracking-tight ${titleColor}`}>
                      {notif.title}
                    </span>
                    <span className="font-mono text-[9px] text-custom-ink/40 dark:text-zinc-500">
                      {new Date(notif.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                  <p className="text-custom-ink/75 dark:text-zinc-300 text-[11px] leading-normal">{notif.message}</p>
                </div>
              );
            })}

            {notifications.length === 0 && (
              <p className="font-mono text-[10px] text-custom-ink/40 dark:text-zinc-500 py-8 text-center">[ No alerts triggered ]</p>
            )}
          </div>
        </div>
      </div>

      {/* QR Code Scanner Overlay Modal */}
      <AnimatePresence>
        {isScannerOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md" id="qr-scanner-overlay">
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-slate-900 border border-slate-800 rounded-[32px] w-full max-w-md p-6 overflow-hidden shadow-2xl relative"
            >
              <div className="flex justify-between items-center mb-5">
                <div className="flex items-center gap-2">
                  <div className="p-2 bg-indigo-500/15 rounded-xl border border-indigo-500/20 text-indigo-400">
                    <QrCode className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-extrabold text-white text-base">QR Scanner & Linker</h3>
                    <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Device Synchronization Matrix</p>
                  </div>
                </div>
                <button 
                  onClick={() => setIsScannerOpen(false)}
                  className="p-1.5 rounded-lg bg-slate-800 text-slate-400 hover:text-white hover:bg-slate-700 transition cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Viewfinder Box */}
              <div className="bg-black aspect-square max-w-[280px] w-full mx-auto relative overflow-hidden rounded-2xl border border-slate-800/80 shadow-inner flex items-center justify-center mb-6">
                {videoStream ? (
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="absolute inset-0 w-full h-full object-cover"
                  />
                ) : (
                  /* Sci-fi radar visual fallback */
                  <div className="absolute inset-0 bg-slate-950 flex flex-col items-center justify-center p-6 text-center overflow-hidden">
                    <div className="absolute inset-0 opacity-10 bg-[radial-gradient(#38bdf8_1px,transparent_1px)] [background-size:16px_16px] pointer-events-none" />
                    <div className="w-20 h-20 rounded-full border border-indigo-500/30 flex items-center justify-center animate-pulse relative">
                      <div className="absolute inset-0 rounded-full border border-dashed border-indigo-400/40 animate-spin" style={{ animationDuration: '8s' }} />
                      <Camera className="w-7 h-7 text-indigo-400" />
                    </div>
                    <p className="text-slate-400 text-[10px] font-bold uppercase tracking-widest mt-4">Holographic Scan Active</p>
                    <p className="text-slate-500 text-[9px] mt-1">Camera disabled or unavailable in container. Use simulator buttons below!</p>
                  </div>
                )}

                {/* Custom bracket borders */}
                <div className="absolute top-3 left-3 w-5 h-5 border-t-2 border-l-2 border-indigo-400 rounded-tl-md" />
                <div className="absolute top-3 right-3 w-5 h-5 border-t-2 border-r-2 border-indigo-400 rounded-tr-md" />
                <div className="absolute bottom-3 left-3 w-5 h-5 border-b-2 border-l-2 border-indigo-400 rounded-bl-md" />
                <div className="absolute bottom-3 right-3 w-5 h-5 border-b-2 border-r-2 border-indigo-400 rounded-br-md" />

                {/* Moving laser scan line */}
                {scanStatus === 'scanning' && (
                  <motion.div
                    className="absolute left-3 right-3 h-[2px] bg-indigo-400 shadow-[0_0_8px_#818cf8] z-10"
                    animate={{ top: ['10%', '90%', '10%'] }}
                    transition={{ repeat: Infinity, duration: 2, ease: 'easeInOut' }}
                  />
                )}

                {/* Success / Error Overlay sheets */}
                {scanStatus === 'success' && (
                  <div className="absolute inset-0 bg-emerald-950/90 backdrop-blur-sm flex flex-col items-center justify-center p-4 text-center z-20 animate-fade-in">
                    <div className="w-12 h-12 bg-emerald-500/20 border border-emerald-400 rounded-full flex items-center justify-center text-emerald-400 mb-3 animate-bounce">
                      <CheckCircle className="w-6 h-6" />
                    </div>
                    <span className="text-[10px] text-emerald-400 font-extrabold uppercase tracking-widest">DEVICE SYNCHRONIZED</span>
                    <h4 className="font-extrabold text-white text-lg mt-1">{scannedName} Linked!</h4>
                    <p className="text-slate-400 text-[10px] mt-1.5">Established secure peer-to-peer family pairing.</p>
                  </div>
                )}

                {scanStatus === 'error' && (
                  <div className="absolute inset-0 bg-rose-950/90 backdrop-blur-sm flex flex-col items-center justify-center p-4 text-center z-20 animate-fade-in">
                    <div className="w-12 h-12 bg-rose-500/20 border border-rose-400 rounded-full flex items-center justify-center text-rose-400 mb-3 animate-bounce">
                      <AlertOctagon className="w-6 h-6" />
                    </div>
                    <span className="text-[10px] text-rose-400 font-extrabold uppercase tracking-widest">PAIRING FAILED</span>
                    <p className="text-white text-xs font-bold mt-1 max-w-[200px]">{scanError}</p>
                    <button
                      onClick={() => setScanStatus('scanning')}
                      className="mt-4 px-3 py-1 bg-rose-600 hover:bg-rose-500 text-white text-[10px] font-bold rounded-lg transition"
                    >
                      Try Again
                    </button>
                  </div>
                )}
              </div>

              {/* Proximity Radar Simulation Panel */}
              <div className="border-t border-slate-800/80 pt-4">
                <div className="flex justify-between items-center mb-3">
                  <span className="text-[10px] text-slate-400 font-black uppercase tracking-wider">Holographic Nearby Signals</span>
                  <span className="bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 px-2 py-0.5 rounded text-[9px] font-bold">
                    {children.filter(c => !c.isPaired).length} Found
                  </span>
                </div>

                {children.filter(c => !c.isPaired).length > 0 ? (
                  <div className="flex flex-col gap-2 max-h-[160px] overflow-y-auto pr-1">
                    {children.filter(c => !c.isPaired).map(kid => (
                      <button
                        key={kid.id}
                        type="button"
                        disabled={scanStatus !== 'scanning'}
                        onClick={() => handleSimulateScan(kid.pairingCode, kid.name)}
                        className="w-full text-left p-3 rounded-2xl bg-slate-900 border border-slate-800/60 hover:border-indigo-500 hover:bg-slate-850/80 transition flex items-center justify-between group cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        <div className="flex items-center gap-2.5">
                          <div className="w-7 h-7 bg-indigo-500/10 text-indigo-400 rounded-lg flex items-center justify-center font-bold text-xs shrink-0">
                            {kid.name.substring(0, 2).toUpperCase()}
                          </div>
                          <div>
                            <span className="font-extrabold text-slate-200 group-hover:text-indigo-400 block text-xs">{kid.name}</span>
                            <span className="text-[9px] text-slate-500 font-mono tracking-tight">Signal: {kid.pairingCode} • Nearby</span>
                          </div>
                        </div>
                        <span className="text-[10px] bg-indigo-500/15 text-indigo-400 border border-indigo-500/20 px-2.5 py-1 rounded-lg font-bold group-hover:bg-indigo-600 group-hover:text-white transition">
                          Simulate Scan
                        </span>
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="bg-slate-900/50 p-4 rounded-2xl text-center border border-slate-800/40">
                    <p className="text-[11px] text-slate-500 leading-relaxed font-semibold">
                      No unpaired simulators found in pairing range. Please make sure you have an unpaired child in the database or Admin console!
                    </p>
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
