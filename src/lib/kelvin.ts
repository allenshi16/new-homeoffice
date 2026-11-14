/** Black-body colour approximation (Tanner Helland). Valid roughly 1000K–40000K. */
export function kelvinToRgb(kelvin: number): [number, number, number] {
  const t = Math.min(400, Math.max(10, kelvin / 100));
  let r: number;
  let g: number;
  let b: number;

  if (t <= 66) r = 255;
  else r = 329.698727446 * Math.pow(t - 60, -0.1332047592);

  if (t <= 66) g = 99.4708025861 * Math.log(t) - 161.1195681661;
  else g = 288.1221695283 * Math.pow(t - 60, -0.0755148492);

  if (t >= 66) b = 255;
  else if (t <= 19) b = 0;
  else b = 138.5177312231 * Math.log(t - 10) - 305.0447927307;

  const clamp = (v: number) => Math.round(Math.min(255, Math.max(0, v)));
  return [clamp(r), clamp(g), clamp(b)];
}

export function kelvinToCss(kelvin: number): string {
  const [r, g, b] = kelvinToRgb(kelvin);
  return `rgb(${r}, ${g}, ${b})`;
}

export interface Band {
  k: number;
  name: string;
  feel: string;
  bestFor: string;
}

export const BANDS: Band[] = [
  {
    k: 2200,
    name: 'Amber',
    feel: 'Very warm, orange-cast. Close to a candle or a vintage filament bulb.',
    bestFor: 'Accent and decorative lighting, bedside lamps, winding down late.',
  },
  {
    k: 2700,
    name: 'Warm white',
    feel: 'The classic household bulb. Yellowish, relaxing, flattering to skin.',
    bestFor: 'Living rooms, bedrooms, evening desk work, dining.',
  },
  {
    k: 3000,
    name: 'Soft white',
    feel: 'Warm but slightly cleaner than 2700K. The hospitality default.',
    bestFor: 'Bathrooms, hallways, kitchens where you want warmth without yellow.',
  },
  {
    k: 3500,
    name: 'Neutral white',
    feel: 'The midpoint. Neither cosy nor clinical.',
    bestFor: 'Mixed-use rooms, retail, offices that want a compromise.',
  },
  {
    k: 4000,
    name: 'Cool white',
    feel: 'Crisp and neutral. Whites look white rather than cream.',
    bestFor: 'Home offices, kitchens, task lighting, video calls.',
  },
  {
    k: 5000,
    name: 'Daylight',
    feel: 'Bright and slightly blue. High apparent contrast.',
    bestFor: 'Workshops, garages, detailed work, colour-matching tasks.',
  },
  {
    k: 6500,
    name: 'Cool daylight',
    feel: 'Approximates an overcast sky. Can feel harsh in a small room.',
    bestFor: 'Industrial spaces, display lighting, very high-alertness tasks.',
  },
];

export function bandFor(kelvin: number): Band {
  let closest = BANDS[0];
  for (const band of BANDS) {
    if (Math.abs(band.k - kelvin) < Math.abs(closest.k - kelvin)) closest = band;
  }
  return closest;
}

export function gradientStops(from = 1800, to = 10000, steps = 40): string {
  const stops: string[] = [];
  for (let i = 0; i <= steps; i++) {
    const k = from + ((to - from) * i) / steps;
    stops.push(`${kelvinToCss(k)} ${((i / steps) * 100).toFixed(1)}%`);
  }
  return stops.join(', ');
}