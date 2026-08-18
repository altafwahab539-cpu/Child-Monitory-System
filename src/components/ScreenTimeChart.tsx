import React, { useState } from 'react';
import { Clock, AlertTriangle, ShieldCheck, Gamepad, Compass, MessageCircle, Youtube, HardDrive } from 'lucide-react';
import { Report, AppUsageItem } from '../types/cms';

interface ScreenTimeChartProps {
  report: Report | null;
  limitMins: number;
}

export default function ScreenTimeChart({ report, limitMins }: ScreenTimeChartProps) {
  const [range, setRange] = useState<'daily' | 'weekly' | 'monthly'>('daily');

  if (!report) {
    return (
      <div className="flex flex-col items-center justify-center p-8 bg-slate-50 border border-dashed border-slate-200 rounded-2xl h-48">
        <Clock className="w-8 h-8 text-slate-300 animate-pulse mb-2" />
        <p className="text-slate-500 text-sm">Loading telemetry metrics...</p>
      </div>
    );
  }

  // Categories helper to map icon
  const getCategoryIcon = (category: string) => {
    switch (category) {
      case 'Gaming':
        return <Gamepad className="w-4 h-4 text-rose-500" />;
      case 'Social Media':
        return <MessageCircle className="w-4 h-4 text-blue-500" />;
      case 'Educational':
        return <Compass className="w-4 h-4 text-emerald-500" />;
      case 'Entertainment':
        return <Youtube className="w-4 h-4 text-amber-500" />;
      default:
        return <HardDrive className="w-4 h-4 text-slate-500" />;
    }
  };

  const getCategoryColor = (category: string) => {
    switch (category) {
      case 'Gaming': return 'bg-rose-500';
      case 'Social Media': return 'bg-blue-500';
      case 'Educational': return 'bg-emerald-500';
      case 'Entertainment': return 'bg-amber-500';
      default: return 'bg-slate-500';
    }
  };

  const getCategoryBg = (category: string) => {
    switch (category) {
      case 'Gaming': return 'bg-rose-50';
      case 'Social Media': return 'bg-blue-50';
      case 'Educational': return 'bg-emerald-50';
      case 'Entertainment': return 'bg-amber-50';
      default: return 'bg-slate-50';
    }
  };

  // Mock weekly report aggregate data
  const weeklyUsage = [
    { label: 'Mon', mins: 120 },
    { label: 'Tue', mins: 165 },
    { label: 'Wed', mins: 90 },
    { label: 'Thu', mins: 180 },
    { label: 'Fri', mins: 210 }, // Limit breach!
    { label: 'Sat', mins: 145 }, // Today
    { label: 'Sun', mins: 80 }
  ];

  const monthlyUsage = [
    { label: 'Week 1', mins: 850 },
    { label: 'Week 2', mins: 1100 },
    { label: 'Week 3', mins: 780 },
    { label: 'Week 4', mins: 950 }
  ];

  const currentUsageTotal = range === 'weekly' 
    ? weeklyUsage.reduce((acc, x) => acc + x.mins, 0)
    : range === 'monthly'
    ? monthlyUsage.reduce((acc, x) => acc + x.mins, 0)
    : report.screenTimeMins;

  const currentLimitTotal = range === 'weekly'
    ? limitMins * 7
    : range === 'monthly'
    ? limitMins * 30
    : limitMins;

  const usagePercent = Math.min(100, Math.round((currentUsageTotal / currentLimitTotal) * 100));
  const isLimitBreached = currentUsageTotal > currentLimitTotal;

  return (
    <div className="bg-white border border-slate-100 rounded-2xl shadow-sm p-5 flex flex-col gap-5" id="screen-time-root">
      {/* Header and Toggle */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-slate-50 pb-4" id="screen-time-header">
        <div>
          <h3 className="font-bold text-slate-800 text-base flex items-center gap-2">
            <Clock className="w-5 h-5 text-indigo-600" /> Screen Time & Telemetry
          </h3>
          <p className="text-xs text-slate-500">Realtime application usage reports and limits checks.</p>
        </div>
        
        <div className="flex bg-slate-100 p-1 rounded-lg self-stretch sm:self-auto">
          {(['daily', 'weekly', 'monthly'] as const).map((r) => (
            <button
              key={r}
              id={`report-tab-${r}`}
              onClick={() => setRange(r)}
              className={`flex-1 sm:flex-initial px-3 py-1 text-xs font-semibold rounded-md transition-all capitalize ${
                range === r ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {r}
            </button>
          ))}
        </div>
      </div>

      {/* Main Stats Block */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-5" id="screen-time-stats">
        {/* Progress Card */}
        <div className="md:col-span-4 p-4 rounded-xl bg-slate-50 border border-slate-100 flex flex-col justify-between relative overflow-hidden">
          <div>
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Active Usage</span>
            <div className="flex items-baseline gap-1 mt-1">
              <span className="text-3xl font-extrabold text-slate-900 tracking-tight">
                {range === 'daily' ? `${Math.floor(currentUsageTotal / 60)}h ${currentUsageTotal % 60}m` : `${(currentUsageTotal / 60).toFixed(1)} hrs`}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              of {range === 'daily' ? `${limitMins} mins` : `${currentLimitTotal / 60}h`} limit
            </p>
          </div>

          <div className="mt-4">
            <div className="flex justify-between items-center text-xs mb-1">
              <span className="font-semibold text-slate-600">Limit Quota</span>
              <span className={`font-bold ${isLimitBreached ? 'text-rose-600' : 'text-indigo-600'}`}>
                {usagePercent}%
              </span>
            </div>
            <div className="w-full bg-slate-200 h-2.5 rounded-full overflow-hidden">
              <div 
                className={`h-full rounded-full transition-all duration-500 ${isLimitBreached ? 'bg-rose-500 animate-pulse' : 'bg-indigo-600'}`}
                style={{ width: `${usagePercent}%` }}
              />
            </div>
          </div>

          {/* Alert Callout */}
          {isLimitBreached ? (
            <div className="mt-3.5 p-2 rounded-lg bg-rose-50 border border-rose-100 flex items-start gap-1.5 text-rose-700 text-xs">
              <AlertTriangle className="w-4 h-4 shrink-0 text-rose-500 mt-0.5" />
              <div>
                <span className="font-bold">Quota Breached!</span> Device locked or notifying.
              </div>
            </div>
          ) : (
            <div className="mt-3.5 p-2 rounded-lg bg-emerald-50 border border-emerald-100 flex items-start gap-1.5 text-emerald-700 text-xs">
              <ShieldCheck className="w-4 h-4 shrink-0 text-emerald-500 mt-0.5" />
              <div>
                <span className="font-bold">Safe Standing.</span> Within parental control parameters.
              </div>
            </div>
          )}
        </div>

        {/* Charts Visual Block */}
        <div className="md:col-span-8 flex flex-col justify-end">
          {range === 'daily' && (
            <div className="flex flex-col h-full justify-between" id="daily-hour-chart">
              <span className="text-xs font-semibold text-slate-500 mb-2">Hourly Screen Activity (Today)</span>
              {/* Simple inline representation of hourly blocks */}
              <div className="grid grid-cols-6 gap-2 items-end h-28 pt-2">
                {[
                  { label: '8 AM', mins: 15 },
                  { label: '12 PM', mins: 45 },
                  { label: '3 PM', mins: 25 },
                  { label: '5 PM', mins: 55 },
                  { label: '7 PM', mins: 5 },
                  { label: '9 PM', mins: 0 }
                ].map((hour, idx) => {
                  const barHeight = Math.max(4, Math.round((hour.mins / 60) * 100));
                  return (
                    <div key={idx} className="flex flex-col items-center gap-1.5 group">
                      <span className="text-[10px] text-slate-400 font-mono scale-90 opacity-0 group-hover:opacity-100 transition-opacity">
                        {hour.mins}m
                      </span>
                      <div className="w-full bg-slate-100 rounded-md relative h-20 flex items-end overflow-hidden border border-slate-100/50">
                        <div 
                          className="w-full bg-indigo-500 hover:bg-indigo-600 rounded-t-sm transition-all duration-300"
                          style={{ height: `${barHeight}%` }}
                        />
                      </div>
                      <span className="text-[10px] text-slate-500 font-semibold">{hour.label}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {range === 'weekly' && (
            <div className="flex flex-col h-full justify-between" id="weekly-trend-chart">
              <span className="text-xs font-semibold text-slate-500 mb-2">Daily Quota Trend (Last 7 Days)</span>
              <div className="grid grid-cols-7 gap-1.5 items-end h-28 pt-2">
                {weeklyUsage.map((day, idx) => {
                  const isDayBreached = day.mins > limitMins;
                  const barHeight = Math.max(4, Math.round((day.mins / 240) * 100));
                  return (
                    <div key={idx} className="flex flex-col items-center gap-1.5 group">
                      <span className={`text-[9px] font-mono scale-90 opacity-0 group-hover:opacity-100 transition-opacity ${isDayBreached ? 'text-rose-600 font-bold' : 'text-slate-500'}`}>
                        {day.mins}m
                      </span>
                      <div className="w-full bg-slate-100 rounded-md relative h-20 flex items-end overflow-hidden">
                        <div 
                          className={`w-full rounded-t-sm transition-all duration-300 ${
                            isDayBreached ? 'bg-rose-500 hover:bg-rose-600' : 'bg-indigo-500 hover:bg-indigo-600'
                          }`}
                          style={{ height: `${barHeight}%` }}
                        />
                      </div>
                      <span className="text-[10px] text-slate-500 font-semibold">{day.label}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {range === 'monthly' && (
            <div className="flex flex-col h-full justify-between" id="monthly-trend-chart">
              <span className="text-xs font-semibold text-slate-500 mb-2">Weekly Cumulative (Current Month)</span>
              <div className="grid grid-cols-4 gap-4 items-end h-28 pt-2">
                {monthlyUsage.map((week, idx) => {
                  const weeklyLimit = limitMins * 7;
                  const isWeekBreached = week.mins > weeklyLimit;
                  const barHeight = Math.max(4, Math.round((week.mins / 1500) * 100));
                  return (
                    <div key={idx} className="flex flex-col items-center gap-1.5 group">
                      <span className="text-[9px] text-slate-500 font-mono scale-90 opacity-0 group-hover:opacity-100 transition-opacity">
                        {week.mins}m
                      </span>
                      <div className="w-full bg-slate-100 rounded-md relative h-20 flex items-end overflow-hidden">
                        <div 
                          className={`w-full rounded-t-sm transition-all duration-300 ${
                            isWeekBreached ? 'bg-rose-500' : 'bg-indigo-500'
                          }`}
                          style={{ height: `${barHeight}%` }}
                        />
                      </div>
                      <span className="text-[10px] text-slate-500 font-semibold">{week.label}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Category Breakdown list & App usage list */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 border-t border-slate-50 pt-4" id="screen-time-breakdown">
        {/* Category breakdown */}
        <div>
          <span className="text-xs font-bold text-slate-400 uppercase tracking-wider block mb-3">Category Breakdown</span>
          <div className="flex flex-col gap-2.5">
            {Object.entries(report.categoriesSummary).map(([cat, mins]) => {
              const totalMins = Object.values(report.categoriesSummary).reduce((a, b) => a + b, 0);
              const catPercent = Math.round((mins / totalMins) * 100);
              return (
                <div key={cat} className="flex items-center justify-between text-xs p-2 rounded-lg hover:bg-slate-50 transition-all border border-slate-50/50">
                  <div className="flex items-center gap-2">
                    <div className={`p-1.5 rounded-md ${getCategoryBg(cat)}`}>
                      {getCategoryIcon(cat)}
                    </div>
                    <div>
                      <span className="font-semibold text-slate-700 block">{cat}</span>
                      <span className="text-[10px] text-slate-400 font-medium">{mins} mins today</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 w-1/3">
                    <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                      <div className={`h-full rounded-full ${getCategoryColor(cat)}`} style={{ width: `${catPercent}%` }} />
                    </div>
                    <span className="font-bold text-slate-500 text-[10px] shrink-0 text-right w-8">{catPercent}%</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Most Used Apps */}
        <div>
          <span className="text-xs font-bold text-slate-400 uppercase tracking-wider block mb-3">Most Used Apps</span>
          <div className="flex flex-col gap-2.5">
            {report.appUsage.map((appItem) => {
              return (
                <div key={appItem.appName} className="flex items-center justify-between text-xs p-2 rounded-lg hover:bg-slate-50 transition-all border border-slate-50/50">
                  <div className="flex items-center gap-2.5">
                    <div className={`w-2 h-2 rounded-full ${getCategoryColor(appItem.category)}`} />
                    <div>
                      <span className="font-semibold text-slate-700 block">{appItem.appName}</span>
                      <span className="text-[10px] text-slate-400 font-medium">{appItem.category}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-bold text-slate-800 font-mono">{appItem.durationMins}m</span>
                    <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 font-bold text-[9px] uppercase tracking-wider">
                      Live
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
