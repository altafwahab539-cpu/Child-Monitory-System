import React, { useState } from 'react';
import { Map, Layers, Compass, Navigation, Shield, Play, RotateCcw, Info } from 'lucide-react';
import { Location, SafetyZone, LocationHistory } from '../types/cms';

interface MapBoxProps {
  currentLocation: Location | null;
  safetyZones: SafetyZone[];
  history: LocationHistory[];
  isReplaying?: boolean;
  replayIndex?: number;
  onSetReplayIndex?: (index: number) => void;
}

export default function MapBox({
  currentLocation,
  safetyZones,
  history,
  isReplaying = false,
  replayIndex = 0,
  onSetReplayIndex
}: MapBoxProps) {
  const [mapStyle, setMapStyle] = useState<'streets' | 'satellite' | 'traffic'>('streets');
  const [showTraffic, setShowTraffic] = useState(true);

  // SF bounding box projection
  const minLat = 37.7550;
  const maxLat = 37.7900;
  const minLng = -122.4450;
  const maxLng = -122.4100;

  const width = 600;
  const height = 450;

  const project = (lat: number, lng: number) => {
    // Prevent out of bounds crash
    const safeLat = Math.max(minLat, Math.min(maxLat, lat));
    const safeLng = Math.max(minLng, Math.min(maxLng, lng));
    
    const x = ((safeLng - minLng) / (maxLng - minLng)) * width;
    const y = (1 - (safeLat - minLat) / (maxLat - minLat)) * height;
    return { x, y };
  };

  // Get active point
  const activeLoc = isReplaying && history.length > 0
    ? history[Math.min(replayIndex, history.length - 1)]
    : currentLocation;

  const projectedActive = activeLoc ? project(activeLoc.latitude, activeLoc.longitude) : { x: width / 2, y: height / 2 };

  // Static roads/map layout to make it look like SF
  const landmarks = [
    { name: 'Lincoln High School', lat: 37.7850, lng: -122.4300, type: 'School' },
    { name: 'Mission Dolores Park', lat: 37.7600, lng: -122.4150, type: 'Playground' },
    { name: 'Home Sanctuary', lat: 37.7749, lng: -122.4194, type: 'Home' },
    { name: 'Saint Mary Medical', lat: 37.7810, lng: -122.4410, type: 'Hospital' }
  ];

  // Primary grid lines representing streets
  const streets = [
    // Horizontals (Avenues)
    { y: 50, name: 'Geary Blvd' },
    { y: 150, name: 'Fulton St' },
    { y: 250, name: 'Fell St' },
    { y: 350, name: '16th St' },
    { y: 410, name: '24th St' },
    // Verticals (Streets)
    { x: 80, name: 'Great Highway' },
    { x: 180, name: 'Park Presidio' },
    { x: 300, name: 'Divisadero St' },
    { x: 420, name: 'Gough St' },
    { x: 520, name: 'Van Ness Ave' }
  ];

  const getThemeColors = () => {
    switch (mapStyle) {
      case 'satellite':
        return {
          bg: 'bg-slate-900',
          water: '#1e293b',
          land: '#0f172a',
          park: '#064e3b',
          road: '#334155',
          text: 'text-slate-300',
          labelText: '#94a3b8'
        };
      case 'traffic':
        return {
          bg: 'bg-zinc-950',
          water: '#090d16',
          land: '#18181b',
          park: '#0f291e',
          road: '#27272a',
          text: 'text-zinc-200',
          labelText: '#71717a'
        };
      default:
        return {
          bg: 'bg-sky-50',
          water: '#bae6fd',
          land: '#f8fafc',
          park: '#dcfce7',
          road: '#e2e8f0',
          text: 'text-slate-800',
          labelText: '#64748b'
        };
    }
  };

  const theme = getThemeColors();

  return (
    <div className="relative flex flex-col bg-white border border-slate-100 rounded-2xl shadow-sm overflow-hidden" id="mapbox-root">
      {/* Map Control Bar */}
      <div className="flex items-center justify-between px-4 py-3 bg-slate-50 border-b border-slate-100" id="mapbox-controls">
        <div className="flex items-center gap-2">
          <Compass className="w-5 h-5 text-indigo-600 animate-spin-slow" />
          <span className="font-semibold text-slate-800 text-sm">Realtime Vector Radar</span>
          {isReplaying && (
            <span className="px-2 py-0.5 rounded bg-indigo-100 text-indigo-700 text-xs font-bold animate-pulse">
              REPLAY ACTIVE
            </span>
          )}
        </div>
        <div className="flex gap-1.5 bg-white p-1 rounded-lg border border-slate-200">
          <button
            id="map-style-streets"
            onClick={() => setMapStyle('streets')}
            className={`px-3 py-1 text-xs font-medium rounded-md transition-all ${
              mapStyle === 'streets' ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            Streets
          </button>
          <button
            id="map-style-satellite"
            onClick={() => setMapStyle('satellite')}
            className={`px-3 py-1 text-xs font-medium rounded-md transition-all ${
              mapStyle === 'satellite' ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            Satellite
          </button>
          <button
            id="map-style-traffic"
            onClick={() => setMapStyle('traffic')}
            className={`px-3 py-1 text-xs font-medium rounded-md transition-all ${
              mapStyle === 'traffic' ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            Traffic
          </button>
        </div>
      </div>

      {/* SVG Canvas Map */}
      <div className={`relative w-full overflow-hidden ${theme.bg} aspect-[4/3] max-h-[420px] transition-all duration-300`} id="map-canvas-container">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-full select-none">
          {/* 1. Water Body Layer (SF Bay / Ocean representation) */}
          <rect x="0" y="0" width="120" height={height} fill={theme.water} opacity="0.85" />
          <rect x="540" y="0" width="60" height="200" fill={theme.water} opacity="0.85" fillRule="evenodd" />

          {/* 2. Park Land Layers */}
          {/* Golden Gate Park Representation */}
          <rect x="120" y="140" width="180" height="80" fill={theme.park} rx="8" opacity="0.8" />
          <text x="130" y="180" fill={mapStyle === 'streets' ? '#166534' : '#a7f3d0'} fontSize="10" fontWeight="600" opacity="0.5">
            Golden Gate Park
          </text>
          
          {/* Mission Dolores Park */}
          <circle cx="480" cy="350" r="40" fill={theme.park} opacity="0.8" />

          {/* 3. Base Roads / Street Grid */}
          {streets.map((st, i) => (
            <g key={i}>
              {'y' in st ? (
                // Horizontal Road
                <>
                  <line x1="0" y1={st.y} x2={width} y2={st.y} stroke={theme.road} strokeWidth={mapStyle === 'traffic' ? '4' : '3'} />
                  {showTraffic && mapStyle === 'traffic' && (
                    <line x1="0" y1={st.y} x2={width} y2={st.y} stroke={i % 3 === 0 ? '#ef4444' : i % 2 === 0 ? '#eab308' : '#22c55e'} strokeWidth="1.5" strokeDasharray="6 3" />
                  )}
                  <text x={width - 70} y={st.y - 4} fill={theme.labelText} fontSize="8" fontWeight="500" opacity="0.4">
                    {st.name}
                  </text>
                </>
              ) : (
                // Vertical Road
                <>
                  <line x1={st.x} y1="0" x2={st.x} y2={height} stroke={theme.road} strokeWidth={mapStyle === 'traffic' ? '4' : '3'} />
                  {showTraffic && mapStyle === 'traffic' && (
                    <line x1={st.x} y1="0" x2={st.x} y2={height} stroke={i % 2 === 0 ? '#22c55e' : '#eab308'} strokeWidth="1.5" strokeDasharray="6 3" />
                  )}
                  <text x={st.x + 4} y="15" fill={theme.labelText} fontSize="8" fontWeight="500" opacity="0.4" transform={`rotate(90, ${st.x + 4}, 15)`}>
                    {st.name}
                  </text>
                </>
              )}
            </g>
          ))}

          {/* 4. Safety Zones (Geofence Circles) */}
          {safetyZones.map((zone) => {
            const pos = project(zone.latitude, zone.longitude);
            // Translate radius in meters to pixels (approximation for visual beauty)
            const radiusPx = Math.max(25, (zone.radius / 300) * 80);

            let strokeColor = '#4f46e5'; // Indigo
            let fillColor = 'rgba(79, 70, 229, 0.08)';
            if (zone.type === 'School') { strokeColor = '#f59e0b'; fillColor = 'rgba(245, 158, 11, 0.08)'; }
            if (zone.type === 'Playground') { strokeColor = '#10b981'; fillColor = 'rgba(16, 185, 129, 0.08)'; }
            if (zone.type === 'Hospital') { strokeColor = '#ef4444'; fillColor = 'rgba(239, 68, 68, 0.08)'; }

            return (
              <g key={zone.id}>
                {zone.isActive && (
                  <>
                    <circle
                      cx={pos.x}
                      cy={pos.y}
                      r={radiusPx}
                      fill={fillColor}
                      stroke={strokeColor}
                      strokeWidth="2"
                      strokeDasharray="4 4"
                      className="animate-pulse-slow"
                    />
                    {/* Zone Badge Center */}
                    <circle cx={pos.x} cy={pos.y} r="4" fill={strokeColor} />
                    <text
                      x={pos.x}
                      y={pos.y - radiusPx - 5}
                      textAnchor="middle"
                      fill={strokeColor}
                      fontSize="9"
                      fontWeight="bold"
                      className="drop-shadow-sm"
                    >
                      🛡️ {zone.name}
                    </text>
                  </>
                )}
              </g>
            );
          })}

          {/* 5. Historical Route Replay Trail */}
          {history.length > 0 && (
            <g>
              {/* Draw connected lines */}
              <path
                d={history.reduce((acc, pt, idx) => {
                  const p = project(pt.latitude, pt.longitude);
                  return idx === 0 ? `M ${p.x} ${p.y}` : `${acc} L ${p.x} ${p.y}`;
                }, '')}
                fill="none"
                stroke="#6366f1"
                strokeWidth="3.5"
                strokeDasharray="4 4"
                opacity="0.6"
              />
              {/* Dots along path */}
              {history.map((pt, i) => {
                const p = project(pt.latitude, pt.longitude);
                const isActiveReplayPoint = isReplaying && i === replayIndex;
                return (
                  <circle
                    key={pt.id || i}
                    cx={p.x}
                    cy={p.y}
                    r={isActiveReplayPoint ? "7" : "3"}
                    fill={isActiveReplayPoint ? "#ef4444" : "#4f46e5"}
                    stroke="white"
                    strokeWidth="1"
                    opacity={isReplaying ? (i <= replayIndex ? 1 : 0.25) : 0.7}
                  />
                );
              })}
            </g>
          )}

          {/* 6. Active Target Pin (Child Location Indicator) */}
          {activeLoc && (
            <g transform={`translate(${projectedActive.x}, ${projectedActive.y})`}>
              {/* Pulsing Outer Rings */}
              <circle cx="0" cy="0" r="22" fill="none" stroke="#ef4444" strokeWidth="1.5" className="animate-ping" opacity="0.35" />
              <circle cx="0" cy="0" r="14" fill="rgba(239, 68, 68, 0.15)" />
              
              {/* Actual Pin */}
              <circle cx="0" cy="0" r="9" fill="#ef4444" stroke="white" strokeWidth="2" className="shadow-lg" />
              {/* Arrow Indicator showing heading */}
              <polygon
                points="0,-12 -3,-7 3,-7"
                fill="#ef4444"
                transform={`rotate(${activeLoc.heading || 0})`}
              />
              
              {/* Label */}
              <g transform="translate(0, -18)">
                <rect x="-35" y="-14" width="70" height="15" rx="3" fill="#1e293b" />
                <text x="0" y="-3" textAnchor="middle" fill="white" fontSize="8" fontWeight="600">
                  {isReplaying ? `JC - Replaying` : `John Connor`}
                </text>
              </g>
            </g>
          )}
        </svg>

        {/* Floating Speed / Compass info */}
        {activeLoc && (
          <div className="absolute bottom-3 left-3 bg-slate-900/90 backdrop-blur-sm text-white px-3 py-1.5 rounded-lg text-xs font-mono flex items-center gap-3 shadow-md border border-slate-700/50">
            <div className="flex items-center gap-1 text-emerald-400">
              <Navigation className="w-3.5 h-3.5 animate-bounce" />
              <span>{activeLoc.speed} km/h</span>
            </div>
            <div className="text-slate-400 border-l border-slate-700 pl-2">
              GPS: {activeLoc.latitude.toFixed(5)}, {activeLoc.longitude.toFixed(5)}
            </div>
          </div>
        )}
      </div>

      {/* Replay Timeline Controls */}
      {isReplaying && history.length > 0 && onSetReplayIndex && (
        <div className="p-4 bg-slate-50 border-t border-slate-100 flex flex-col gap-2" id="replay-timeline">
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span className="flex items-center gap-1">
              <RotateCcw className="w-3 h-3 text-indigo-500" /> Start (60 mins ago)
            </span>
            <span className="text-slate-800 font-semibold">
              Point {replayIndex + 1} of {history.length} ({new Date(history[replayIndex]?.timestamp).toLocaleTimeString()})
            </span>
            <span>Now</span>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={() => onSetReplayIndex(Math.max(0, replayIndex - 1))}
              disabled={replayIndex === 0}
              className="p-1.5 rounded bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              ◀
            </button>
            <input
              type="range"
              min="0"
              max={history.length - 1}
              value={replayIndex}
              onChange={(e) => onSetReplayIndex(parseInt(e.target.value))}
              className="flex-1 accent-indigo-600 h-1.5 bg-slate-200 rounded-lg cursor-pointer"
            />
            <button
              onClick={() => onSetReplayIndex(Math.min(history.length - 1, replayIndex + 1))}
              disabled={replayIndex === history.length - 1}
              className="p-1.5 rounded bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              ▶
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
