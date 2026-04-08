'use client';

import { useState, useEffect } from 'react';
import {
  fetchWeather,
  getWeatherInfo,
  type WeatherData,
} from '../lib/weather';
import lakeAnnaImg from '../lib/lake-anna.webp';
import smlImg from '../lib/smith-mtn-lake.jpg';
import jamesRiverImg from '../lib/james-river.jpg';
import lakeGastonImg from '../lib/lake-gaston.jpg';
import buggsIslandImg from '../lib/buggs-island.jpg';
import theChickImg from '../lib/the-chick.jpg';

const LAKE_ANNA = { lat: 37.87, lon: -77.83, name: 'Lake Anna' };
const SML = { lat: 37.079625, lon: -79.610993, name: 'Smith Mountain Lake' };
const JAMES_RIVER = { lat: 37.410, lon: -77.368, name: 'James River (Osborne Landing)' };
const LAKE_GASTON = { lat: 36.5694, lon: -77.8681, name: 'Lake Gaston (Pea Hill Creek)' };
const BUGGS_ISLAND = { lat: 36.626101, lon: -78.524101, name: 'Kerr Lake (Buggs Island)' };
const THE_CHICK = { lat: 37.2683, lon: -76.8782, name: 'The Chick (Riverfront Park)' };

async function reverseGeocode(lat: number, lon: number): Promise<string> {
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}&zoom=10`
    );
    const data = await res.json();
    return data.address?.city || data.address?.town || data.address?.village || data.address?.county || 'Current location';
  } catch {
    return 'Current location';
  }
}

type LocationSource = 'lake-anna' | 'sml' | 'james-river' | 'lake-gaston' | 'buggs-island' | 'the-chick' | 'current';

function cvtTemp(c: number) {
  return Math.round(c * 9 / 5 + 32);
}

function fmtTemp(c: number) {
  return `${cvtTemp(c)}°`;
}

function fmtHour(isoTime: string) {
  return new Date(isoTime).toLocaleTimeString('en-US', { hour: 'numeric', hour12: true });
}

function fmtDay(isoDate: string) {
  const date = new Date(isoDate + 'T12:00:00');
  const today = new Date();
  today.setHours(12, 0, 0, 0);
  const diff = Math.round((date.getTime() - today.getTime()) / 86_400_000);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  return date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
}

function fmtWind(kmh: number) {
  return `${Math.round(kmh * 0.621371)} mph`;
}

function fmtPrecip(mm: number) {
  return `${(mm * 0.0393701).toFixed(2)}"`;
}

function windDir(deg: number) {
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return dirs[Math.round(deg / 45) % 8];
}

// Lunar cycle math — no API needed.
// Reference: known new moon on 2000-01-06 at 18:14 UTC.
const LUNAR_CYCLE = 29.53059;
const KNOWN_NEW_MOON = new Date('2000-01-06T18:14:00Z');

function moonAge(isoDate: string): number {
  const date = new Date(isoDate + 'T12:00:00');
  const daysSince = (date.getTime() - KNOWN_NEW_MOON.getTime()) / 86_400_000;
  return ((daysSince % LUNAR_CYCLE) + LUNAR_CYCLE) % LUNAR_CYCLE;
}

function daysFromFullMoon(isoDate: string): number {
  const age = moonAge(isoDate);
  let diff = age - 14.765;
  if (diff > 14.765) diff -= LUNAR_CYCLE;
  if (diff < -14.765) diff += LUNAR_CYCLE;
  return diff; // negative = before full moon, positive = after
}

function moonPhaseEmoji(isoDate: string): string {
  const age = moonAge(isoDate);
  const phases = ['🌑','🌒','🌓','🌔','🌕','🌖','🌗','🌘'];
  return phases[Math.round(age / (LUNAR_CYCLE / 8)) % 8];
}

function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function getBgGradient(code: number) {
  if (code === 0 || code === 1) return 'from-sky-400 to-blue-600';
  if (code === 2 || code === 3) return 'from-slate-400 to-slate-600';
  if (code <= 49) return 'from-slate-300 to-slate-500';
  if (code <= 69 || (code >= 80 && code <= 82)) return 'from-slate-500 to-slate-700';
  if (code <= 79 || (code >= 85 && code <= 86)) return 'from-blue-200 to-slate-400';
  return 'from-slate-600 to-slate-800';
}

export default function WeatherWidget() {
  const [location, setLocation] = useState<{ lat: number; lon: number; name: string } | null>(null);
  const [locationSource, setLocationSource] = useState<LocationSource | null>(null);
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [selectedDayIdx, setSelectedDayIdx] = useState<number | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [geoError, setGeoError] = useState(false);

  useEffect(() => {
    if (!navigator.geolocation) { setLocation(LAKE_ANNA); setLocationSource('lake-anna'); return; }
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude: lat, longitude: lon } = pos.coords;
        const name = await reverseGeocode(lat, lon);
        setLocation({ lat, lon, name });
        setLocationSource('current');
      },
      () => { setLocation(LAKE_ANNA); setLocationSource('lake-anna'); },
    );
  }, []);

  useEffect(() => {
    if (!location) return;
    setLoading(true);
    setError(null);
    setSelectedDayIdx(null);
    fetchWeather(location.lat, location.lon)
      .then(setWeather)
      .catch(() => setError('Could not load weather data. Please try again.'))
      .finally(() => setLoading(false));
  }, [location]);

  function selectCurrentLocation() {
    if (!navigator.geolocation) { setGeoError(true); return; }
    setGeoError(false);
    setLoading(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude: lat, longitude: lon } = pos.coords;
        const name = await reverseGeocode(lat, lon);
        setLocation({ lat, lon, name });
        setLocationSource('current');
      },
      () => { setGeoError(true); setLoading(false); },
    );
  }

  const code = weather?.current.weather_code ?? 0;
  const { description, emoji } = getWeatherInfo(code);
  const bg = getBgGradient(code);
  const headerImg =
    locationSource === 'lake-anna' ? lakeAnnaImg.src :
    locationSource === 'sml' ? smlImg.src :
    locationSource === 'james-river' ? jamesRiverImg.src :
    locationSource === 'lake-gaston' ? lakeGastonImg.src :
    locationSource === 'buggs-island' ? buggsIslandImg.src :
    locationSource === 'the-chick' ? theChickImg.src :
    null;

  // Slice hourly data starting from the current hour (or start of a selected day)
  const nowIndex = weather
    ? Math.max(0, weather.hourly.time.findIndex(t => new Date(t) > new Date(weather.current.time)) - 1)
    : 0;
  const hourlyStartIndex = weather && selectedDayIdx !== null
    ? Math.max(0, weather.hourly.time.findIndex(t => t.startsWith(weather.daily.time[selectedDayIdx])))
    : nowIndex;
  const hourlyWindow = weather ? weather.hourly.time.slice(hourlyStartIndex, hourlyStartIndex + 24) : [];

  return (
    <div className="w-full max-w-sm mx-auto flex flex-col gap-0 rounded-3xl overflow-hidden shadow-2xl font-sans">
      {/* Header / current conditions */}
      <div
        className={`text-white px-6 pt-6 pb-5 ${headerImg ? 'bg-cover bg-center' : `bg-gradient-to-br ${bg}`}`}
        style={headerImg ? {
          backgroundImage: `linear-gradient(rgba(0,0,0,0.25), rgba(0,0,0,0.4)), url(${headerImg})`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
        } : undefined}
      >
        {/* Location selector */}
        <div className="mb-5">
          <select
            value={locationSource ?? ''}
            onChange={(e) => {
              const val = e.target.value as LocationSource;
              if (val === 'current') { selectCurrentLocation(); return; }
              if (val === 'lake-anna') { setLocation(LAKE_ANNA); setLocationSource('lake-anna'); }
              if (val === 'sml') { setLocation(SML); setLocationSource('sml'); }
              if (val === 'james-river') { setLocation(JAMES_RIVER); setLocationSource('james-river'); }
              if (val === 'lake-gaston') { setLocation(LAKE_GASTON); setLocationSource('lake-gaston'); }
              if (val === 'buggs-island') { setLocation(BUGGS_ISLAND); setLocationSource('buggs-island'); }
              if (val === 'the-chick') { setLocation(THE_CHICK); setLocationSource('the-chick'); }
            }}
            className="w-full appearance-none bg-white/15 backdrop-blur-sm text-white text-sm font-medium rounded-full px-4 py-2 pr-8 border border-white/20 focus:outline-none focus:ring-2 focus:ring-white/30 cursor-pointer"
            style={{ backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'%3E%3Cpath fill='white' d='M6 8L1 3h10z'/%3E%3C/svg%3E")`, backgroundRepeat: 'no-repeat', backgroundPosition: 'right 14px center' }}
          >
            <option value="lake-anna" className="bg-zinc-800 text-white">Lake Anna</option>
            <option value="sml" className="bg-zinc-800 text-white">Smith Mountain Lake</option>
            <option value="james-river" className="bg-zinc-800 text-white">James River (Osborne Landing)</option>
            <option value="lake-gaston" className="bg-zinc-800 text-white">Lake Gaston (Pea Hill Creek)</option>
            <option value="buggs-island" className="bg-zinc-800 text-white">Kerr Lake (Buggs Island)</option>
            <option value="the-chick" className="bg-zinc-800 text-white">The Chick (Riverfront Park)</option>
            <option value="current" className="bg-zinc-800 text-white">Where I am now</option>
          </select>
        </div>
        {geoError && (
          <p className="text-white/70 text-xs text-center -mt-3 mb-3">Location access denied</p>
        )}

        {loading && (
          <div className="flex items-center justify-center h-32 text-white/70 text-sm">Loading…</div>
        )}

        {!loading && error && (
          <div className="text-white/80 text-sm text-center py-8">{error}</div>
        )}

        {!loading && !error && weather && location && (
          <>
            <div>
              <p className="text-white/80 text-sm font-medium">{location.name}</p>
              <p className="text-7xl font-thin mt-1 leading-none">{fmtTemp(weather.current.temperature_2m)}</p>
              <p className="text-white/60 text-xs mt-1">
                H: {fmtTemp(weather.daily.temperature_2m_max[0])} &nbsp; L: {fmtTemp(weather.daily.temperature_2m_min[0])}
              </p>
              <p className="text-white/80 text-sm mt-2">{emoji} {description}</p>
            </div>
            <div className="flex gap-4 mt-3 text-white/70 text-xs">
              <span>Feels like {fmtTemp(weather.current.apparent_temperature)}F</span>
              <span>Humidity {weather.current.relative_humidity_2m}%</span>
              <span>{Math.round(weather.current.pressure_msl)} hPa</span>
            </div>
            {(() => {
              const today = todayIso();
              const diff = daysFromFullMoon(today);
              const absDiff = Math.abs(diff);
              if (absDiff > 3) return null;
              const label = absDiff < 0.75
                ? 'Full moon — peak fishing'
                : diff < 0
                  ? `Full moon in ${Math.ceil(absDiff)} day${Math.ceil(absDiff) !== 1 ? 's' : ''} — good fishing`
                  : `Full moon was ${Math.ceil(absDiff)} day${Math.ceil(absDiff) !== 1 ? 's' : ''} ago — good fishing`;
              return (
                <div className="flex items-center gap-2 mt-3 bg-white/10 rounded-full px-3 py-1.5 w-fit">
                  <span className="text-base leading-none">{moonPhaseEmoji(today)}</span>
                  <span className="text-base leading-none">🐟</span>
                  <span className="text-white/90 text-xs font-medium">{label}</span>
                </div>
              );
            })()}
          </>
        )}

      </div>

      {weather && (
        <>
          {/* Hourly forecast */}
          <div className="bg-white dark:bg-zinc-900 px-4 py-4 border-b border-zinc-100 dark:border-zinc-800">
            <div className="flex items-center justify-between mb-3 px-2">
              <p className="text-xs font-semibold text-zinc-400 uppercase tracking-wider">
                {selectedDayIdx === null ? 'Hourly' : fmtDay(weather.daily.time[selectedDayIdx])}
              </p>
              {selectedDayIdx !== null && (
                <button onClick={() => setSelectedDayIdx(null)} className="text-xs text-blue-400 hover:text-blue-500">
                  Back to today
                </button>
              )}
            </div>
            <div className="flex gap-1 overflow-x-auto pb-1 scrollbar-hide">
              {hourlyWindow.map((time, i) => {
                const idx = hourlyStartIndex + i;
                const tempC = i === 0 && selectedDayIdx === null ? weather.current.temperature_2m : weather.hourly.temperature_2m[idx];
                const wCode = weather.hourly.weather_code[idx];
                const precipProb = weather.hourly.precipitation_probability[idx];
                const precipMm = weather.hourly.precipitation[idx];
                const windSpd = weather.hourly.wind_speed_10m[idx];
                const windDeg = weather.hourly.wind_direction_10m[idx];
                const { emoji: wEmoji } = getWeatherInfo(wCode);
                return (
                  <div
                    key={time}
                    className="flex flex-col items-center gap-1 min-w-[72px] rounded-xl px-2 py-2 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors"
                  >
                    <span className="text-xs text-zinc-400">{i === 0 && selectedDayIdx === null ? 'Now' : fmtHour(time)}</span>
                    <span className="text-lg">{wEmoji}</span>
                    <span className="text-sm font-medium text-zinc-700 dark:text-zinc-200">{fmtTemp(tempC)}</span>
                    <span className="text-xs text-blue-400">
                      {precipMm > 0 ? fmtPrecip(precipMm) : `${precipProb}%`}
                    </span>
                    <span className="flex items-center gap-1 text-xs text-zinc-400">
                      <span style={{ display: 'inline-block', transform: `rotate(${(windDeg + 180) % 360}deg)`, lineHeight: 1 }}>↑</span>
                      <span>{windDir((windDeg + 180) % 360)}</span>
                    </span>
                    <span className="text-xs text-zinc-400">{fmtWind(windSpd)}</span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 7-day forecast */}
          <div className="bg-white dark:bg-zinc-900 px-6 py-4">
            <p className="text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-2">5-Day Forecast</p>
            <div className="flex flex-col divide-y divide-zinc-100 dark:divide-zinc-800">
              {weather.daily.time.map((date, i) => {
                const wCode = weather.daily.weather_code[i];
                const maxC = weather.daily.temperature_2m_max[i];
                const minC = weather.daily.temperature_2m_min[i];
                const precipMm = weather.daily.precipitation_sum[i];
                const windMax = weather.daily.wind_speed_10m_max[i];
                const { emoji: wEmoji } = getWeatherInfo(wCode);
                const moonDiff = daysFromFullMoon(date);
                const absDiff = Math.abs(moonDiff);
                const isFullMoon = absDiff < 0.75;
                const moonOpacity = absDiff <= 3 ? Math.max(0, 0.22 - absDiff * 0.06) : 0;
                const isSelected = selectedDayIdx === i;
                return (
                  <div
                    key={date}
                    onClick={() => setSelectedDayIdx(isSelected ? null : i)}
                    className="flex items-center py-2.5 gap-3 rounded-lg px-1 -mx-1 cursor-pointer hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors"
                    style={isSelected
                      ? { backgroundColor: 'rgba(59,130,246,0.08)' }
                      : moonOpacity > 0 ? { backgroundColor: `rgba(251, 191, 36, ${moonOpacity})` } : undefined}
                  >
                    <span className="text-sm text-zinc-500 dark:text-zinc-400 w-24 shrink-0">{fmtDay(date)}</span>
                    <span className="text-xl w-7 text-center">{isFullMoon ? '🌕' : wEmoji}</span>
                    <div className="flex flex-col gap-0.5 flex-1">
                      {precipMm > 0 && (
                        <span className="text-xs text-blue-400">{fmtPrecip(precipMm)}</span>
                      )}
                      <span className="text-xs text-zinc-400">{fmtWind(windMax)}</span>
                    </div>
                    <div className="flex gap-2 text-sm ml-auto">
                      <span className="font-medium text-zinc-700 dark:text-zinc-200">{fmtTemp(maxC)}</span>
                      <span className="text-zinc-400">{fmtTemp(minC)}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
