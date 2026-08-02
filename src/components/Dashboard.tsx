import { useState, useEffect, useRef, useCallback } from 'react';
import { Bell, ShieldAlert, LayoutDashboard, LineChart, Network, Video } from 'lucide-react';
import MapSimulation, { type VehicleType, type TrafficDensity } from './MapSimulation';
import Sidebar from './Sidebar';
import EventLog from './EventLog';
import Controls from './Controls';
import DetectionFeed from './DetectionFeed';
import Analytics from './Analytics';
import Architecture from './Architecture';

type Tab = 'dashboard' | 'analytics' | 'architecture' | 'cameras';
type EventEntry = { id: number; text: string; time: string; type: 'info' | 'alert' | 'success' };

interface DashboardProps {
  autoStart?: boolean;
}

export default function Dashboard({ autoStart = false }: DashboardProps) {
  const [activeTab, setActiveTab] = useState<Tab>('dashboard');
  const [isSimulating, setIsSimulating] = useState(false);
  const [isComplete, setIsComplete] = useState(false);
  const [simulationTime, setSimulationTime] = useState(0);
  const [events, setEvents] = useState<EventEntry[]>([]);
  const [vehicleType, setVehicleType] = useState<VehicleType>('Type-1 Ambulance');
  const [trafficDensity, setTrafficDensity] = useState<TrafficDensity>('High (Rush Hour)');
  // Bumped on every reset/start so <MapSimulation key={simKey} /> remounts
  // and re-initializes its own route progress, instead of MapSimulation
  // having to reset itself by calling setState synchronously in an effect.
  const [simKey, setSimKey] = useState(0);

  // Tracks in-flight setTimeout ids from startSimulation() so a rapid
  // reset -> start doesn't leave a stale timeout from the previous run
  // still queued up to fire (previously this fired duplicate/incorrect
  // events after a quick restart).
  const pendingTimeouts = useRef<ReturnType<typeof setTimeout>[]>([]);

  const clearPendingTimeouts = () => {
    pendingTimeouts.current.forEach(clearTimeout);
    pendingTimeouts.current = [];
  };

  useEffect(() => clearPendingTimeouts, []);

  // Simulation time loop - stops counting once the corridor is complete,
  // instead of running forever after the vehicle has already arrived.
  useEffect(() => {
    let interval: ReturnType<typeof setInterval>;
    if (isSimulating && !isComplete) {
      interval = setInterval(() => {
        setSimulationTime(prev => prev + 1);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [isSimulating, isComplete]);

  const addEvent = useCallback((text: string, type: 'info' | 'alert' | 'success') => {
    setEvents(prev => [{
      id: Date.now() + Math.random(),
      text,
      type,
      time: new Date().toLocaleTimeString([], { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' })
    }, ...prev].slice(0, 50));
  }, []);

  const startSimulation = useCallback((vehicle: VehicleType) => {
    clearPendingTimeouts();
    setSimKey(k => k + 1);
    setIsComplete(false);
    setSimulationTime(0);
    setIsSimulating(true);

    const vehicleLabel = vehicle === 'Type-1 Ambulance' ? 'Emergency vehicle' : vehicle;
    addEvent(`🚨 ${vehicleLabel} detected at AIIMS`, "alert");
    pendingTimeouts.current.push(
      setTimeout(() => addEvent("📡 Route calculated: AIIMS → Safdarjung Hospital", "info"), 1000),
      setTimeout(() => addEvent("🔔 Driver alert sent to 14 nearby vehicles", "info"), 2000)
    );
  }, [addEvent]);

  const resetSimulation = useCallback(() => {
    clearPendingTimeouts();
    setIsSimulating(false);
    setIsComplete(false);
    setSimulationTime(0);
    setEvents([]);
  }, []);

  const handleComplete = useCallback(() => {
    setIsComplete(true);
  }, []);

  // Auto-launch the simulation when arriving via the "Watch Demo" button
  useEffect(() => {
    if (autoStart) startSimulation(vehicleType);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoStart]);

  const statusLabel = isComplete ? 'CORRIDOR CLEARED' : isSimulating ? 'EMERGENCY ACTIVE' : 'SYSTEM READY';
  const statusDotClass = isComplete ? 'bg-blue-400' : isSimulating ? 'bg-brand-red' : 'bg-brand-green';

  return (
    <div className="flex flex-col h-screen w-full bg-brand-navy">
      {/* Top Bar */}
      <header className="h-16 border-b border-white/10 flex items-center justify-between px-6 bg-brand-navy/80 backdrop-blur-md z-50">
        <div className="flex items-center gap-4">
          <ShieldAlert className="w-6 h-6 text-brand-green" />
          <h1 className="text-xl font-bold font-sans tracking-wide">
            New Delhi 
            <span className="text-gray-500 font-mono text-sm ml-3 font-normal">LIVE TRAFFIC CONTROL</span>
          </h1>
        </div>
        
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-2">
            <div className={`w-3 h-3 rounded-full ${statusDotClass} animate-pulse`} />
            <span className="font-mono text-sm text-gray-300">
              {statusLabel}
            </span>
          </div>
          <div className="font-mono text-sm border font-bold border-white/20 px-3 py-1 rounded bg-black/30">
            {new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </div>
          <button className="relative p-2 text-gray-400 hover:text-white transition-colors">
            <Bell className="w-5 h-5" />
            <span className="absolute top-1 right-1 w-2 h-2 bg-brand-amber rounded-full"></span>
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <div className="flex flex-1 overflow-hidden">
        {/* Navigation Sidebar (Thin) */}
        <nav className="w-16 border-r border-white/10 flex flex-col items-center py-6 gap-6 bg-brand-navy/50">
          <button 
            onClick={() => setActiveTab('dashboard')} 
            className={`p-3 rounded-xl transition-all ${activeTab === 'dashboard' ? 'bg-brand-green/20 text-brand-green glow-border' : 'text-gray-500 hover:text-white hover:bg-white/5'}`}
            title="Dashboard"
          >
            <LayoutDashboard className="w-6 h-6" />
          </button>
          <button 
            onClick={() => setActiveTab('cameras')} 
            className={`p-3 rounded-xl transition-all ${activeTab === 'cameras' ? 'bg-brand-green/20 text-brand-green glow-border' : 'text-gray-500 hover:text-white hover:bg-white/5'}`}
            title="AI Detection Feeds"
          >
            <Video className="w-6 h-6" />
          </button>
          <button 
            onClick={() => setActiveTab('analytics')} 
            className={`p-3 rounded-xl transition-all ${activeTab === 'analytics' ? 'bg-brand-green/20 text-brand-green glow-border' : 'text-gray-500 hover:text-white hover:bg-white/5'}`}
            title="Analytics"
          >
            <LineChart className="w-6 h-6" />
          </button>
          <button 
            onClick={() => setActiveTab('architecture')} 
            className={`p-3 rounded-xl transition-all ${activeTab === 'architecture' ? 'bg-brand-green/20 text-brand-green glow-border' : 'text-gray-500 hover:text-white hover:bg-white/5'}`}
            title="System Architecture"
          >
            <Network className="w-6 h-6" />
          </button>
        </nav>

        {/* Dynamic Content Panel */}
        <div className="flex-1 flex overflow-hidden">
          {activeTab === 'dashboard' && (
            <>
              {/* Left Panel - Live Stats */}
              <div className="w-80 border-r border-white/10 flex flex-col bg-brand-navy/30">
                <Sidebar 
                  isSimulating={isSimulating}
                  isComplete={isComplete}
                  simulationTime={simulationTime} 
                />
              </div>

              {/* Center Panel - Map & Controls */}
              <div className="flex-1 flex flex-col min-w-0">
                <div className="flex-1 relative p-4">
                  <div className="absolute inset-4 border border-white/10 rounded-xl overflow-hidden bg-black/40">
                    <MapSimulation 
                      key={simKey}
                      isSimulating={isSimulating}
                      vehicleType={vehicleType}
                      trafficDensity={trafficDensity}
                      addEvent={addEvent}
                      onComplete={handleComplete}
                    />
                  </div>
                </div>
                <div className="h-64 border-t border-white/10 bg-brand-navy/60 p-4">
                  <Controls 
                    onStart={() => startSimulation(vehicleType)}
                    onReset={resetSimulation} 
                    isSimulating={isSimulating}
                    isComplete={isComplete}
                    vehicleType={vehicleType}
                    onVehicleTypeChange={setVehicleType}
                    trafficDensity={trafficDensity}
                    onTrafficDensityChange={setTrafficDensity}
                  />
                </div>
              </div>

              {/* Right Panel - Event Log */}
              <div className="w-80 border-l border-white/10 flex flex-col bg-brand-navy/30">
                <EventLog events={events} />
              </div>
            </>
          )}

          {activeTab === 'cameras' && (
            <div className="w-full flex">
                <DetectionFeed isSimulating={isSimulating} vehicleType={vehicleType} />
            </div>
          )}

          {activeTab === 'analytics' && (
            <div className="w-full p-8 overflow-y-auto">
              <Analytics />
            </div>
          )}

          {activeTab === 'architecture' && (
            <div className="w-full p-8 flex items-center justify-center overflow-y-auto">
              <Architecture />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
