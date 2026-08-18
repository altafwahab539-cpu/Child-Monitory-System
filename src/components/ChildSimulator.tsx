import React, { useState, useEffect } from 'react';
import { 
  AlertOctagon, Battery, Wifi, ShieldAlert, Smartphone, Sliders, CheckCircle, 
  Tv, Compass, MessageSquare, Play, HelpCircle, Eye, Info
} from 'lucide-react';
import QRCode from 'qrcode';
import { Child, Device, Location, Settings } from '../types/cms';

interface ChildSimulatorProps {
  childId: string;
  triggerBeep: () => void;
}

export default function ChildSimulator({ childId, triggerBeep }: ChildSimulatorProps) {
  const [child, setChild] = useState<Child | null>(null);
  const [device, setDevice] = useState<Device | null>(null);
  const [location, setLocation] = useState<Location | null>(null);
  const [parentSettings, setParentSettings] = useState<Settings | null>(null);
  const [qrCodeUrl, setQrCodeUrl] = useState<string>('');

  const [activeApp, setActiveApp] = useState<string>('Home Screen');
  const [isSOSPressing, setIsSOSPressing] = useState(false);
  const [sosSuccess, setSosSuccess] = useState(false);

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

  // Fetch child variables
  const fetchChildData = async () => {
    try {
      const resKids = await fetch('/api/children');
      const kids: Child[] = await safeJson(resKids, '/api/children');
      const currentKid = kids.find(c => c.id === childId);
      if (currentKid) setChild(currentKid);

      const resDev = await fetch('/api/devices');
      const devs: Device[] = await safeJson(resDev, '/api/devices');
      const kidDev = devs.find(d => d.childId === childId);
      if (kidDev) setDevice(kidDev);

      if (kidDev) {
        const resLoc = await fetch(`/api/locations/device/${kidDev.id}`);
        if (resLoc.ok) {
          const loc = await safeJson(resLoc, `/api/locations/device/${kidDev.id}`);
          setLocation(loc);
        }
      }

      // Fetch parents settings to enforce app blocks
      if (currentKid && currentKid.isPaired) {
        const resSet = await fetch(`/api/settings/parent/${currentKid.parentId}`);
        if (resSet.ok) {
          const set = await safeJson(resSet, `/api/settings/parent/${currentKid.parentId}`);
          setParentSettings(set);
        }
      }
    } catch (e: any) {
      const msg = e?.message || String(e);
      if (msg.includes('fetch') || msg.includes('HTTP error') || msg.includes('Failed to fetch') || msg.includes('401') || msg.includes('404')) {
        console.warn('Child simulator telemetry poll skipped (transient state):', msg);
      } else {
        console.error('Error polling child portal stats:', e);
      }
    }
  };

  useEffect(() => {
    fetchChildData();
    const interval = setInterval(fetchChildData, 1500);
    return () => clearInterval(interval);
  }, [childId]);

  useEffect(() => {
    if (child?.pairingCode) {
      QRCode.toDataURL(child.pairingCode, {
        margin: 1,
        width: 140,
        color: {
          dark: '#4f46e5',
          light: '#ffffff'
        }
      })
      .then(url => setQrCodeUrl(url))
      .catch(err => console.error('Error generating QR code:', err));
    }
  }, [child?.pairingCode]);

  // Handle manual battery slider change
  const handleBatteryChange = async (val: number) => {
    if (!device) return;
    const updated = { ...device, batteryLevel: val };
    setDevice(updated);
    try {
      await fetch(`/api/devices/${device.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updated)
      });
    } catch (e) {
      console.error(e);
    }
  };

  // Handle charging toggle
  const toggleCharging = async () => {
    if (!device) return;
    const updated = { ...device, isCharging: !device.isCharging };
    setDevice(updated);
    try {
      await fetch(`/api/devices/${device.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updated)
      });
    } catch (e) {
      console.error(e);
    }
  };

  // Handle Internet connection toggle
  const toggleInternet = async () => {
    if (!device) return;
    const isNowOnline = device.internetStatus !== 'connected';
    const updated = { 
      ...device, 
      internetStatus: isNowOnline ? 'connected' as const : 'disconnected' as const,
      wifiName: isNowOnline ? 'Cyberdyne_Secure' : 'No Connection',
      isOnline: isNowOnline
    };
    setDevice(updated);
    try {
      await fetch(`/api/devices/${device.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updated)
      });
    } catch (e) {
      console.error(e);
    }
  };

  // Trigger Emergency SOS Panic button
  const triggerSOS = async () => {
    setSosSuccess(false);
    triggerBeep();
    try {
      const res = await fetch('/api/sos/trigger', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ childId })
      });
      if (res.ok) {
        setSosSuccess(true);
        setTimeout(() => setSosSuccess(false), 4000);
      }
    } catch (e) {
      console.error(e);
    }
  };

  // Simulate active app usage
  const selectSimulatedApp = (appName: string) => {
    setActiveApp(appName);
  };

  // Check if chosen app is parentally blocked
  const isAppBlocked = (appName: string) => {
    if (!parentSettings) return false;
    const rule = parentSettings.appBlockRules.find(r => r.appName === appName);
    return rule ? rule.isBlocked : false;
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 p-4 max-w-7xl mx-auto text-custom-ink dark:text-zinc-100 transition-colors" id="child-simulator-root">
      
      {/* 1. PHYSICAL SMARTPHONE CONTAINER (LEFT) */}
      <div className="lg:col-span-5 flex justify-center" id="phone-wrapper">
        <div className="w-[310px] h-[640px] bg-custom-ink text-custom-bg dark:bg-zinc-950 dark:text-zinc-100 rounded-[32px] border-[10px] border-custom-ink dark:border-zinc-800 shadow-xl relative flex flex-col p-3 overflow-hidden select-none">
          
          {/* Speaker grill and camera island notch */}
          <div className="absolute top-4 left-1/2 -translate-x-1/2 w-32 h-6 bg-custom-ink dark:bg-zinc-950 rounded-full flex items-center justify-center gap-1.5 z-50">
            <div className="w-1.5 h-1.5 bg-zinc-800 rounded-full" />
            <div className="w-12 h-1 bg-zinc-800 rounded-full" />
            <div className="w-2 h-2 bg-zinc-900 rounded-full" />
          </div>

          {/* Status Bar */}
          <div className="flex justify-between items-center text-[10px] font-mono font-bold text-custom-bg dark:text-zinc-350 px-5 pt-3 mb-1.5 z-40">
            <span>23:55</span>
            <div className="flex items-center gap-1.5">
              <Wifi className={`w-3.5 h-3.5 ${device?.internetStatus === 'connected' ? 'text-emerald-400' : 'text-zinc-600'}`} />
              <div className="flex items-center gap-0.5">
                <span>{device ? Math.floor(device.batteryLevel) : 100}%</span>
                <Battery className={`w-4 h-3.5 ${device?.batteryLevel && device.batteryLevel < 20 ? 'text-rose-500' : 'text-custom-bg'}`} />
              </div>
            </div>
          </div>

          {/* INTERNAL SCREEN CONTAINER */}
          <div className="flex-1 bg-custom-bg dark:bg-zinc-900 rounded-[24px] overflow-hidden flex flex-col relative border border-custom-ink/10" id="smartphone-screen">
            
            {/* Conditional Block Screen Layer */}
            {activeApp !== 'Home Screen' && isAppBlocked(activeApp) ? (
              <div className="absolute inset-0 bg-custom-ink/95 dark:bg-zinc-950/95 backdrop-blur-md z-40 flex flex-col items-center justify-center p-6 text-center animate-fade-in" id="app-block-shield">
                <div className="w-14 h-14 rounded-full bg-rose-500/10 flex items-center justify-center border border-rose-500/20 mb-4 animate-bounce">
                  <AlertOctagon className="w-7 h-7 text-rose-500" />
                </div>
                <h4 className="font-display font-extrabold text-custom-bg dark:text-zinc-100 text-base uppercase tracking-tight">App Lock Active</h4>
                <p className="text-custom-bg/75 dark:text-zinc-400 text-xs mt-2 leading-relaxed">
                  Access to <strong className="text-white font-mono">{activeApp}</strong> is blocked to maintain safety boundaries.
                </p>
                <div className="mt-6 border-t border-custom-bg/10 dark:border-zinc-800/60 pt-4 w-full">
                  <button
                    onClick={() => setActiveApp('Home Screen')}
                    className="w-full py-2 bg-custom-bg text-custom-ink dark:bg-zinc-800 dark:text-zinc-200 hover:opacity-90 font-mono font-bold text-[10px] uppercase tracking-widest rounded-xs border border-custom-bg cursor-pointer transition-colors"
                  >
                    Return to Home
                  </button>
                </div>
              </div>
            ) : null}

            {/* Simulated Home Screen View */}
            {activeApp === 'Home Screen' && (
              <div className="flex-1 flex flex-col p-4 justify-between text-custom-ink dark:text-zinc-200" id="phone-homescreen">
                {/* Header Welcome info */}
                <div>
                  <div className="text-center py-2">
                    <span className="text-[9px] text-custom-ink/50 dark:text-zinc-400 font-mono font-bold uppercase tracking-widest block">COMPANION LINK</span>
                    <h5 className="text-base font-bold tracking-tight text-custom-ink dark:text-zinc-100 mt-0.5">{child ? child.name : 'Child Device'}</h5>
                    {child?.isPaired ? (
                      <span className="inline-flex items-center gap-1 bg-emerald-500/15 border border-emerald-500/30 text-emerald-600 dark:text-emerald-450 px-2 py-0.5 rounded-xs text-[9px] font-mono font-bold mt-1.5 uppercase">
                        Fully Paired
                      </span>
                    ) : (
                      <div className="mt-3 p-3 bg-custom-ink/5 dark:bg-zinc-850 border border-custom-ink/10 rounded-xs flex flex-col items-center gap-2">
                        <span className="text-[9px] text-custom-ink/50 dark:text-zinc-400 font-mono font-bold uppercase tracking-widest block">Pairing QR Code</span>
                        {qrCodeUrl ? (
                          <div className="bg-white p-2 rounded-xs shadow relative overflow-hidden">
                            <img src={qrCodeUrl} alt="Pairing QR Code" className="w-24 h-24 object-contain" />
                            {/* Scanning laser line */}
                            <div className="absolute left-0 right-0 h-[1.5px] bg-custom-accent shadow-[0_0_8px_#4f46e5] animate-pulse" style={{ top: '45%' }} />
                          </div>
                        ) : (
                          <div className="w-24 h-24 bg-custom-ink/10 dark:bg-zinc-800 rounded-xs animate-pulse" />
                        )}
                        <div className="text-center mt-1">
                          <span className="text-[8px] text-custom-ink/40 dark:text-zinc-500 font-mono font-bold block uppercase">Manual Token</span>
                          <code className="text-[10px] font-bold text-custom-accent dark:text-indigo-400 font-mono tracking-wider">{child?.pairingCode}</code>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Active Simulator apps grid */}
                  <div className="mt-4">
                    <span className="text-[9px] font-mono font-bold text-custom-ink/50 dark:text-zinc-400 uppercase tracking-widest block mb-2">Simulate Open Apps</span>
                    <div className="grid grid-cols-2 gap-2">
                      {[
                        { name: 'Roblox', icon: '🎮', cat: 'Gaming' },
                        { name: 'TikTok', icon: '🎵', cat: 'Social' },
                        { name: 'Duolingo', icon: '🦉', cat: 'Education' },
                        { name: 'Minecraft', icon: '🧱', cat: 'Gaming' }
                      ].map((appItem) => {
                        const isBlocked = isAppBlocked(appItem.name);
                        return (
                          <button
                            key={appItem.name}
                            onClick={() => selectSimulatedApp(appItem.name)}
                            className="p-2.5 bg-transparent hover:bg-custom-ink/5 dark:hover:bg-zinc-800/50 rounded-xs flex flex-col items-center border border-custom-ink/10 dark:border-zinc-800 text-center gap-1 transition relative cursor-pointer"
                          >
                            {isBlocked && <span className="absolute top-1 right-1 text-[10px]">🚫</span>}
                            <span className="text-base">{appItem.icon}</span>
                            <div>
                              <span className="text-[10px] font-bold text-custom-ink dark:text-zinc-100 block">{appItem.name}</span>
                              <span className="text-[7.5px] text-custom-ink/40 dark:text-zinc-500 uppercase font-mono font-bold">{appItem.cat}</span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* CRITICAL SOS PANIC ALARM ROW */}
                <div className="flex flex-col items-center gap-2 mb-2" id="panic-button-row">
                  <button
                    onMouseDown={() => setIsSOSPressing(true)}
                    onMouseUp={() => setIsSOSPressing(false)}
                    onTouchStart={() => setIsSOSPressing(true)}
                    onTouchEnd={() => setIsSOSPressing(false)}
                    onClick={triggerSOS}
                    className={`w-24 h-24 rounded-full bg-rose-600 text-white flex flex-col items-center justify-center border-4 border-rose-950 shadow-md relative cursor-pointer active:scale-95 transition-all ${
                      isSOSPressing ? 'scale-105 bg-rose-700 animate-pulse' : ''
                    }`}
                  >
                    {/* Glowing pulse aura */}
                    <div className="absolute inset-0 rounded-full bg-red-500/20 animate-ping -z-10" />
                    <AlertOctagon className="w-6 h-6 text-white animate-bounce mb-0.5" />
                    <span className="text-[10px] font-mono font-bold tracking-widest text-white">SOS</span>
                    <span className="text-[7.5px] text-rose-100 font-bold uppercase tracking-wider scale-90">TAP TO ALERT</span>
                  </button>

                  {sosSuccess ? (
                    <span className="bg-rose-500 text-white font-mono font-bold text-[9px] py-0.5 px-2.5 rounded-xs animate-pulse">
                      🚨 SOS BROADCASTED!
                    </span>
                  ) : (
                    <span className="text-[8px] text-custom-ink/40 dark:text-zinc-500 font-mono font-bold uppercase">Bypass constraints</span>
                  )}
                </div>
              </div>
            )}

            {/* Simulated Active App Sandbox Layer */}
            {activeApp !== 'Home Screen' && !isAppBlocked(activeApp) && (
              <div className="flex-1 flex flex-col bg-custom-ink dark:bg-zinc-950 p-4 text-custom-bg" id="phone-sandbox-view">
                <div className="flex justify-between items-center border-b border-custom-bg/10 pb-2 mb-4">
                  <div className="flex items-center gap-1.5 text-custom-bg">
                    <span className="text-sm">
                      {activeApp === 'Roblox' ? '🎮' : activeApp === 'TikTok' ? '🎵' : activeApp === 'Duolingo' ? '🦉' : '🧱'}
                    </span>
                    <span className="text-xs font-mono font-bold uppercase tracking-wider">{activeApp} Sandbox</span>
                  </div>
                  <button
                    onClick={() => setActiveApp('Home Screen')}
                    className="text-[9px] bg-custom-bg text-custom-ink font-mono font-bold px-2 py-1 rounded-xs uppercase tracking-wider hover:opacity-95 transition cursor-pointer"
                  >
                    Back to Screen
                  </button>
                </div>

                <div className="flex-1 flex flex-col items-center justify-center text-center p-4">
                  <div className="w-12 h-12 rounded-full bg-custom-bg/10 flex items-center justify-center mb-4">
                    <Tv className="w-5 h-5 text-custom-bg/70 animate-pulse" />
                  </div>
                  <span className="text-[9px] text-custom-bg/50 font-mono font-bold block uppercase tracking-widest">Simulating App Usage</span>
                  <h4 className="text-sm font-bold mt-1">Screentime accumulates...</h4>
                  <p className="text-[10px] text-custom-bg/70 leading-relaxed mt-2 font-mono">
                    Playing {activeApp} is allowed. System reports are logging active session counters.
                  </p>
                </div>

                <div className="text-center py-2 text-[8px] text-custom-bg/35 font-mono uppercase font-bold tracking-wider">
                  Parent rules check every 1s
                </div>
              </div>
            )}
          </div>

          {/* Physical phone Home indicator line */}
          <div className="w-24 h-1 bg-custom-ink/15 dark:bg-zinc-800 rounded-full mx-auto mt-2 mb-1 cursor-pointer" onClick={() => setActiveApp('Home Screen')} />
        </div>
      </div>

      {/* 2. SIMULATOR ENVIRONMENT MANIPULATION & CONTROLS (RIGHT) */}
      <div className="lg:col-span-7 flex flex-col gap-6" id="env-controls">
        <div className="swiss-card p-6 flex flex-col gap-5">
          <div>
            <h3 className="font-mono text-[10px] font-bold uppercase tracking-wider text-custom-ink dark:text-zinc-200">
              <span className="opacity-50">[01]</span> Telemetry Controllers
            </h3>
            <p className="text-xs text-custom-ink/65 dark:text-zinc-400 mt-2 leading-relaxed">
              Directly manipulate the simulated child's hardware environment. Slide percentages or flip switches to audit how parent dashboards react.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5" id="controls-grid">
            {/* Battery slider */}
            <div className="p-4 border-1.5 border-custom-ink/10 dark:border-zinc-850 rounded-xs flex flex-col gap-2.5">
              <div className="flex justify-between items-center text-xs">
                <span className="font-mono text-[9px] font-bold uppercase tracking-wider text-custom-ink/60 dark:text-zinc-400">Battery Level</span>
                <span className="font-mono font-bold text-custom-ink dark:text-zinc-100">
                  {device ? Math.floor(device.batteryLevel) : 100}%
                </span>
              </div>
              <input
                type="range"
                min="2"
                max="100"
                value={device ? Math.floor(device.batteryLevel) : 100}
                onChange={(e) => handleBatteryChange(parseInt(e.target.value))}
                className="w-full accent-custom-accent h-1.5 bg-custom-ink/10 dark:bg-zinc-800 rounded-lg cursor-pointer"
              />
              <span className="font-mono text-[8px] text-custom-ink/40 dark:text-zinc-500 uppercase font-bold">Slide below 15% to test real-time parent alert!</span>
            </div>

            {/* Quick toggles */}
            <div className="p-4 border-1.5 border-custom-ink/10 dark:border-zinc-850 rounded-xs flex flex-col justify-between gap-3">
              <div className="flex justify-between items-center text-xs">
                <span className="font-mono text-[9px] font-bold uppercase tracking-wider text-custom-ink/60 dark:text-zinc-400">Power Plug Status</span>
                <button
                  type="button"
                  onClick={toggleCharging}
                  className={`px-3 py-1.5 rounded-xs text-[9px] font-mono font-bold uppercase tracking-wider cursor-pointer border-1.5 transition-colors ${
                    device?.isCharging 
                      ? 'bg-emerald-600 text-white border-emerald-600' 
                      : 'bg-transparent text-custom-ink border-custom-ink/20 dark:text-zinc-300 dark:border-zinc-800 hover:border-custom-ink'
                  }`}
                >
                  {device?.isCharging ? 'CHARGING' : 'DISCHARGING'}
                </button>
              </div>

              <div className="flex justify-between items-center text-xs border-t border-custom-ink/5 dark:border-zinc-850 pt-2.5">
                <span className="font-mono text-[9px] font-bold uppercase tracking-wider text-custom-ink/60 dark:text-zinc-400">Network Link</span>
                <button
                  type="button"
                  onClick={toggleInternet}
                  className={`px-3 py-1.5 rounded-xs text-[9px] font-mono font-bold uppercase tracking-wider cursor-pointer border-1.5 transition-colors ${
                    device?.internetStatus === 'connected' 
                      ? 'bg-emerald-600 text-white border-emerald-600' 
                      : 'bg-transparent text-custom-ink border-custom-ink/20 dark:text-zinc-300 dark:border-zinc-800 hover:border-custom-ink'
                  }`}
                >
                  {device?.internetStatus === 'connected' ? 'CONNECTED' : 'DISCONNECTED'}
                </button>
              </div>
            </div>
          </div>

          {/* Location status telemetry info */}
          <div className="p-4 border-1.5 border-custom-accent/15 dark:border-indigo-900/40 bg-custom-accent/5 rounded-xs text-xs">
            <h5 className="font-mono text-[9px] font-bold uppercase tracking-wider text-custom-accent dark:text-indigo-400 mb-1 flex items-center gap-1">📍 GPS Satellites Active</h5>
            <p className="text-custom-ink/70 dark:text-zinc-350 text-[11px] leading-normal font-mono">
              The internal simulation coordinates shift automatically to test geofence rules.
            </p>
            {location ? (
              <div className="mt-3 grid grid-cols-2 gap-2 font-mono text-[9px] uppercase text-custom-ink/75 dark:text-zinc-300 bg-custom-bg dark:bg-zinc-950 border border-custom-ink/15 dark:border-zinc-850 p-2 rounded-xs">
                <span>Lat: {location.latitude.toFixed(5)}</span>
                <span>Lng: {location.longitude.toFixed(5)}</span>
                <span>Speed: {location.speed} km/h</span>
                <span>Heading: {Math.round(location.heading)}°</span>
              </div>
            ) : (
              <span className="font-mono text-[9px] text-custom-ink/40 dark:text-zinc-500 uppercase mt-2 block">Acquiring locks...</span>
            )}
          </div>
        </div>

        {/* Permissions diagnostic panels */}
        <div className="swiss-card p-6 flex flex-col gap-4">
          <h4 className="font-mono text-[10px] font-bold uppercase tracking-wider text-custom-ink dark:text-zinc-200">
            <span className="opacity-50">[02]</span> Permission Auditor
          </h4>
          <p className="text-xs text-custom-ink/65 dark:text-zinc-400 leading-normal">
            Transparently lists device system authorities granted to parent-child link protocol:
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-3.5 rounded-xs border-1.5 border-custom-ink/10 dark:border-zinc-850 bg-transparent text-xs">
              <span className="font-mono text-[9px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 block mb-1">🗺️ Background GPS</span>
              <span className="text-[10px] text-custom-ink/60 dark:text-zinc-500 leading-snug">Allows geofence safety boundary updates while screen is offline.</span>
            </div>
            <div className="p-3.5 rounded-xs border-1.5 border-custom-ink/10 dark:border-zinc-850 bg-transparent text-xs">
              <span className="font-mono text-[9px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 block mb-1">🔋 Power Metrics</span>
              <span className="text-[10px] text-custom-ink/60 dark:text-zinc-500 leading-snug">Exposes hardware levels to confirm the kid remains contactable.</span>
            </div>
            <div className="p-3.5 rounded-xs border-1.5 border-custom-ink/10 dark:border-zinc-850 bg-transparent text-xs">
              <span className="font-mono text-[9px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 block mb-1">🔔 Alarm Dispatch</span>
              <span className="text-[10px] text-custom-ink/60 dark:text-zinc-500 leading-snug">Empowers real-time locks, overrides, and instant SOS alerts.</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
