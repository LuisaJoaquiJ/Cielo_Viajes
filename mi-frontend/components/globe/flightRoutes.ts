export type FlightHub = {
  name: string
  lat: number
  lon: number
}

export type FlightRoute = {
  from: number
  to: number
}

/** Escalas del avión en el globo del inicio. El orden es el salto: Bogotá → Nueva York → Londres → Dubái → Tokio → Sídney → Bogotá. */
export const FLIGHT_HUBS: FlightHub[] = [
  { name: 'Bogotá', lat: 4.711, lon: -74.072 },
  { name: 'Nueva York', lat: 40.712, lon: -74.006 },
  { name: 'Londres', lat: 51.507, lon: -0.127 },
  { name: 'Dubái', lat: 25.204, lon: 55.27 },
  { name: 'Tokio', lat: 35.676, lon: 139.65 },
  { name: 'Sídney', lat: -33.868, lon: 151.209 },
]

export const FLIGHT_ROUTES: FlightRoute[] = [
  { from: 0, to: 1 },
  { from: 1, to: 2 },
  { from: 2, to: 3 },
  { from: 3, to: 4 },
  { from: 4, to: 5 },
  { from: 5, to: 0 },
]
