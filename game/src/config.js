// Aurora Post: course constants, difficulty presets and palette.
export const COURSE = {
  gateCount: 12,
  gateSpacing: 620,       // metres between mail gates along the fjord
  firstGateZ: 900,
  runwayZ: 900 + 12 * 620 + 700,
  gateRadius: 34,
  startAltitude: 46,
  ceiling: 620,
};
export const DIFFICULTIES = {
  calm:   { label: 'Calm Night',  wind: 0.35, fuel: 100, gateRadius: 40, scoreMul: 1 },
  mail:   { label: 'Mail Run',    wind: 1.0,  fuel: 82,  gateRadius: 34, scoreMul: 1.5 },
  storm:  { label: 'Aurora Gale', wind: 1.9,  fuel: 68,  gateRadius: 28, scoreMul: 2.2 },
};
export const PALETTE = {
  ink: '#eaf6ff', dim: '#9db8d6', brass: '#f2c14e', mint: '#57ffd2',
  rose: '#ff7a9c', violet: '#9a7bff', panel: 'rgba(8,18,36,.78)',
  panelEdge: 'rgba(140,220,255,.45)',
};
export const PLANE = {
  stallSpeed: 34,        // m/s, below this the wing lets go
  maxSpeed: 118,
  cruiseThrottle: 0.62,
  turnRate: 0.85,        // rad/s at full bank
  climbRate: 26,
};
