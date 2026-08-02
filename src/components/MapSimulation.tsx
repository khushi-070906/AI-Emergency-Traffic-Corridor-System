import { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

export type VehicleType = 'Type-1 Ambulance' | 'Fire Engine' | 'Police Pursuit';
export type TrafficDensity = 'High (Rush Hour)' | 'Medium' | 'Low (Night)';

interface MapSimulationProps {
  isSimulating: boolean;
  vehicleType: VehicleType;
  trafficDensity: TrafficDensity;
  addEvent: (text: string, type: 'info' | 'alert' | 'success') => void;
  onComplete: () => void;
}

// Fixed route coordinates matching the grid nodes
const ROUTE_NODES = [
  { id: '1,4', x: 20, y: 80, name: 'AIIMS' }, // Start
  { id: '2,4', x: 40, y: 80 },
  { id: '2,3', x: 40, y: 60 },
  { id: '3,3', x: 60, y: 60 },
  { id: '3,2', x: 60, y: 40 },
  { id: '4,2', x: 80, y: 40, name: 'Safdarjung' } // End
];

const GRID_POSITIONS = [20, 40, 60, 80];

// Base civilian traffic loops that never cross the active corridor
const CIVILIAN_ROUTE_POOL = [
  { start: { x: 20, y: 20 }, end: { x: 80, y: 20 }, duration: 15 },
  { start: { x: 80, y: 80 }, end: { x: 80, y: 60 }, duration: 8 },
  { start: { x: 60, y: 80 }, end: { x: 60, y: 95 }, duration: 5 },
  { start: { x: 40, y: 40 }, end: { x: 20, y: 40 }, duration: 10 },
  { start: { x: 20, y: 60 }, end: { x: 20, y: 95 }, duration: 9 },
  { start: { x: 95, y: 40 }, end: { x: 95, y: 80 }, duration: 12 },
];

// Traffic density controls how many civilian vehicles are on the grid and
// how fast they move (rush hour = more cars, moving more slowly).
const DENSITY_SETTINGS: Record<TrafficDensity, { count: number; speedMultiplier: number }> = {
  'High (Rush Hour)': { count: 6, speedMultiplier: 1.6 },
  'Medium': { count: 4, speedMultiplier: 1 },
  'Low (Night)': { count: 2, speedMultiplier: 0.6 },
};

const VEHICLE_STYLES: Record<VehicleType, { label: string; stripeColor: string }> = {
  'Type-1 Ambulance': { label: 'AMBULANCE', stripeColor: '#ff3b3b' },
  'Fire Engine': { label: 'FIRE ENGINE', stripeColor: '#ff3b3b' },
  'Police Pursuit': { label: 'POLICE UNIT', stripeColor: '#3b82f6' },
};

export default function MapSimulation({ isSimulating, vehicleType, trafficDensity, addEvent, onComplete }: MapSimulationProps) {
  // Component is remounted (via a `key` prop in Dashboard) whenever the
  // simulation resets, so this always starts fresh at node 0 - no need to
  // reset it manually inside an effect.
  const [currentNodeIndex, setCurrentNodeIndex] = useState(0);
  const totalNodes = ROUTE_NODES.length;
  const vehicleStyle = VEHICLE_STYLES[vehicleType];

  useEffect(() => {
    if (!isSimulating) return;

    // Move the vehicle one node forward every 4 seconds
    const interval = setInterval(() => {
      setCurrentNodeIndex(prev => {
        if (prev < totalNodes - 1) {
          const nextNode = ROUTE_NODES[prev + 1];
          addEvent(`✅ Signal at ${nextNode.x},${nextNode.y} overridden to GREEN`, "success");
          return prev + 1;
        }
        return prev;
      });
    }, 4000);

    return () => clearInterval(interval);
  }, [isSimulating, totalNodes, addEvent]);

  // Fire completion once the vehicle reaches the final node. This runs as
  // its own effect (rather than inside the setState updater above) so the
  // "arrived" side effects only ever fire once, from an effect reacting to
  // committed state - not from inside a state updater.
  useEffect(() => {
    if (isSimulating && currentNodeIndex === totalNodes - 1) {
      addEvent(`🏥 ${vehicleStyle.label} reached destination. Corridor closing.`, "info");
      onComplete();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentNodeIndex]);

  // Civilian traffic depends only on density + simulation state, so memoize
  // it instead of rebuilding a new array (and re-triggering layout) on
  // every render.
  const civilianRoutes = useMemo(() => {
    const { count, speedMultiplier } = DENSITY_SETTINGS[trafficDensity];
    return CIVILIAN_ROUTE_POOL.slice(0, count).map(route => ({
      ...route,
      duration: route.duration * speedMultiplier,
    }));
  }, [trafficDensity]);

  // Determine signal color for a grid node
  const getSignalColor = (nodeX: number, nodeY: number) => {
    if (!isSimulating) return "fill-brand-red"; // Default all reds on grid intersections

    const routeIndex = ROUTE_NODES.findIndex(n => n.x === nodeX && n.y === nodeY);
    const isCurrentOrUpcoming = routeIndex !== -1 && routeIndex >= currentNodeIndex;

    if (isCurrentOrUpcoming) {
      return "fill-brand-green shadow-[0_0_10px_#00ff88]";
    }

    return "fill-brand-red";
  };

  // Helper to render the grid intersections
  const renderGrid = () => {
    // Each road line only needs to be drawn once per position, not once per
    // (x, y) pair - the previous nested loop drew every line 4x over.
    const roadLines = GRID_POSITIONS.flatMap(pos => [
      <line key={`lh-${pos}`} x1="0" y1={pos} x2="100" y2={pos} stroke="rgba(255,255,255,0.1)" strokeWidth="2" />,
      <line key={`lv-${pos}`} x1={pos} y1="0" x2={pos} y2="100" stroke="rgba(255,255,255,0.1)" strokeWidth="2" />,
    ]);

    const signals = GRID_POSITIONS.flatMap(x =>
      GRID_POSITIONS.map(y => (
        <circle
          key={`sig-${x}-${y}`}
          cx={x} cy={y} r="1.5"
          className={`${getSignalColor(x, y)} transition-colors duration-500`}
        />
      ))
    );

    return (
      <svg className="w-full h-full" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice">
        <defs>
          <radialGradient id="ambGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="rgba(0, 255, 136, 0.8)" />
            <stop offset="100%" stopColor="rgba(0, 255, 136, 0)" />
          </radialGradient>
        </defs>

        {roadLines}

        {/* Active Corridor Highlights */}
        <AnimatePresence>
          {isSimulating && currentNodeIndex < totalNodes - 1 && (
            <motion.polyline
              initial={{ pathLength: 0, opacity: 0 }}
              animate={{ pathLength: 1, opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 1 }}
              points={ROUTE_NODES.map(n => `${n.x},${n.y}`).join(' ')}
              fill="none"
              stroke="#00ff88"
              strokeWidth="1.5"
              strokeDasharray="2,1"
              className="drop-shadow-[0_0_5px_#00ff88]"
            />
          )}
        </AnimatePresence>

        {signals}

        {/* Civilian Cars (loop count/speed driven by selected traffic density) */}
        {civilianRoutes.map((route, i) => (
           <motion.circle
             key={`civ-${i}`}
             r="1"
             fill="#ffffff"
             initial={{ cx: route.start.x, cy: route.start.y }}
             animate={{ cx: route.end.x, cy: route.end.y }}
             transition={{
               duration: route.duration,
               repeat: Infinity,
               repeatType: 'reverse',
               ease: "linear"
             }}
           />
        ))}

        {/* The Emergency Vehicle */}
        <AnimatePresence>
          {isSimulating && (
            <motion.g
              initial={{
                x: ROUTE_NODES[0].x,
                y: ROUTE_NODES[0].y
              }}
              animate={{
                x: ROUTE_NODES[currentNodeIndex]?.x ?? ROUTE_NODES[totalNodes - 1].x,
                y: ROUTE_NODES[currentNodeIndex]?.y ?? ROUTE_NODES[totalNodes - 1].y
              }}
              transition={{
                duration: 4,
                ease: "easeInOut"
              }}
            >
              <circle r="6" fill="url(#ambGlow)" className="animate-pulse" />
              <rect x="-2" y="-1.5" width="4" height="3" fill="#ffffff" rx="0.5" />
              <rect x="-0.5" y="-1.5" width="1" height="3" fill={vehicleStyle.stripeColor} />
              <rect x="-2" y="-0.5" width="4" height="1" fill={vehicleStyle.stripeColor} />
            </motion.g>
          )}
        </AnimatePresence>

        {/* Labels */}
        <text x="21" y="84" fill="#666" fontSize="3" fontFamily="monospace">AIIMS</text>
        <text x="75" y="38" fill="#666" fontSize="3" fontFamily="monospace">Safdarjung</text>
      </svg>
    );
  };

  return (
    <div className="w-full h-full bg-[#111624] relative">
      {/* Decorative Grid overlays */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(0,0,0,0)_0%,rgba(10,15,30,0.8)_100%)] pointer-events-none" />
      {renderGrid()}

      {/* HUD Layer overlay */}
      <div className="absolute top-4 left-4 font-mono text-xs text-brand-green bg-brand-navy/80 px-3 py-1 rounded border border-brand-green/30 backdrop-blur-sm">
        CAM_VIEW: OVERHEAD_SAT
      </div>
      {isSimulating && (
        <div className="absolute top-4 right-4 font-mono text-xs text-white bg-black/60 px-3 py-1 rounded border border-white/10">
          TRACKING: {vehicleStyle.label}
        </div>
      )}
      <div className="absolute bottom-4 right-4 font-mono text-[10px] text-gray-500">
        LAT: 28.56708, LNG: 77.21004
      </div>
    </div>
  );
}
