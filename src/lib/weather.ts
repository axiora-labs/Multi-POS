import type { WeatherData, WeatherDay } from '@/lib/types';

const DISTRICTS: Record<string, { lat: number; lon: number }> = {
  Colombo: { lat: 6.9271, lon: 79.8612 },
  Gampaha: { lat: 7.084, lon: 79.999 },
  Kalutara: { lat: 6.5854, lon: 79.9607 },
  Kandy: { lat: 7.2906, lon: 80.6337 },
  Matale: { lat: 7.4675, lon: 80.6234 },
  'Nuwara Eliya': { lat: 6.9497, lon: 80.7891 },
  Galle: { lat: 6.0535, lon: 80.221 },
  Matara: { lat: 5.9485, lon: 80.5353 },
  Hambantota: { lat: 6.1246, lon: 81.1185 },
  Jaffna: { lat: 9.6615, lon: 80.0255 },
  Kilinochchi: { lat: 9.3961, lon: 80.3982 },
  Mannar: { lat: 8.981, lon: 79.9044 },
  Vavuniya: { lat: 8.7514, lon: 80.4971 },
  Mullaitivu: { lat: 9.267, lon: 80.814 },
  Batticaloa: { lat: 7.7102, lon: 81.6924 },
  Ampara: { lat: 7.2975, lon: 81.682 },
  Trincomalee: { lat: 8.5874, lon: 81.2152 },
  Kurunegala: { lat: 7.4863, lon: 80.3623 },
  Puttalam: { lat: 8.0362, lon: 79.8283 },
  Anuradhapura: { lat: 8.3114, lon: 80.4037 },
  Polonnaruwa: { lat: 7.9403, lon: 81.0188 },
  Badulla: { lat: 6.9934, lon: 81.055 },
  Monaragala: { lat: 6.8728, lon: 81.3507 },
  Ratnapura: { lat: 6.6828, lon: 80.3992 },
  Kegalle: { lat: 7.2513, lon: 80.3464 },
};

const labels: Record<number, string> = {
  0: 'Clear', 1: 'Mostly clear', 2: 'Partly cloudy', 3: 'Overcast', 45: 'Fog', 48: 'Fog',
  51: 'Light drizzle', 53: 'Drizzle', 55: 'Heavy drizzle', 61: 'Light rain', 63: 'Rain', 65: 'Heavy rain',
  80: 'Showers', 81: 'Showers', 82: 'Heavy showers', 95: 'Thunderstorm', 96: 'Thunderstorm', 99: 'Thunderstorm',
};

const cache = new Map<string, { data: WeatherData; at: number }>();

function fallback(district: string): WeatherData {
  const now = new Date();
  return {
    district,
    current: { temp: 28, rain: 35, label: 'Partly cloudy', wind: 8, humidity: 76 },
    hours: Array.from({ length: 24 }).map((_, i) => { const d = new Date(now); d.setHours(d.getHours() + i); return { time: d.toISOString(), temp: 28, rain_probability: 35, precipitation: 0, code: 2, wind: 8 }; }),
    days: Array.from({ length: 7 }).map((_, i) => {
      const d = new Date(now); d.setDate(d.getDate() + i);
      return { date: d.toISOString().slice(0, 10), max: 29 + (i % 3), min: 21, rain: i === 2 ? 78 : 25 + i * 5, code: i === 2 ? 63 : 2, label: i === 2 ? 'Rain' : 'Partly cloudy' };
    }),
    fetched_at: now.toISOString(),
  };
}

export async function getWeather(district: string): Promise<WeatherData> {
  if (!district || !(district in DISTRICTS)) return fallback(district || 'Your location');
  const key = district;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < 30 * 60 * 1000) return hit.data;
  const { lat, lon } = DISTRICTS[key];
  const base = process.env.OPEN_METEO_API_KEY ? 'https://customer-api.open-meteo.com/v1/forecast' : 'https://api.open-meteo.com/v1/forecast';
  const params = new URLSearchParams({
    latitude: String(lat), longitude: String(lon),
    current: 'temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,rain,weather_code,cloud_cover,wind_speed_10m,wind_gusts_10m',
    hourly: 'temperature_2m,relative_humidity_2m,apparent_temperature,precipitation_probability,precipitation,rain,showers,weather_code,cloud_cover,wind_gusts_10m,wind_speed_10m,visibility',
    daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,rain_sum,precipitation_probability_max,wind_speed_10m_max,wind_gusts_10m_max,sunrise,sunset',
    timezone: 'Asia/Colombo', forecast_days: '7', models: process.env.OPEN_METEO_MODEL || 'best_match',
  });
  if (process.env.OPEN_METEO_API_KEY) params.set('apikey', process.env.OPEN_METEO_API_KEY);
  try {
    const res = await fetch(`${base}?${params.toString()}`, { next: { revalidate: 1800 }, signal: AbortSignal.timeout(4000) });
    if (!res.ok) throw new Error('weather failed');
    const j = await res.json();
    const days: WeatherDay[] = (j.daily?.time || []).map((date: string, i: number) => ({
      date, max: Math.round(j.daily.temperature_2m_max[i]), min: Math.round(j.daily.temperature_2m_min[i]),
      rain: j.daily.precipitation_probability_max?.[i] ?? 0, code: j.daily.weather_code[i],
      label: labels[j.daily.weather_code[i]] || 'Forecast',
    }));
    const hours = (j.hourly?.time || []).slice(0, 48).map((time: string, i: number) => ({
      time, temp: Math.round(j.hourly.temperature_2m[i]), rain_probability: j.hourly.precipitation_probability?.[i] ?? 0,
      precipitation: j.hourly.precipitation?.[i] ?? 0, code: j.hourly.weather_code?.[i] ?? 0, wind: Math.round(j.hourly.wind_speed_10m?.[i] ?? 0),
    }));
    const data: WeatherData = {
      district: key,
      current: {
        temp: Math.round(j.current?.temperature_2m ?? 28), rain: j.current?.precipitation ?? 0,
        label: labels[j.current?.weather_code] || 'Partly cloudy',
        wind: Math.round(j.current?.wind_speed_10m ?? 0), humidity: Math.round(j.current?.relative_humidity_2m ?? 0),
      },
      hours, days, fetched_at: new Date().toISOString(),
    };
    cache.set(key, { data, at: Date.now() });
    return data;
  } catch {
    const data = fallback(key);
    cache.set(key, { data, at: Date.now() });
    return data;
  }
}

export function rainAdvice(w: WeatherData) {
  const wet = w.days.slice(0, 3).some((d) => d.rain >= 60);
  if (wet) return 'Rain is likely in the next three days. Plan delivery cover, protect stock and expect softer footfall.';
  return 'The next three days look mostly dry. Normal staffing and outdoor promotions should be fine.';
}
