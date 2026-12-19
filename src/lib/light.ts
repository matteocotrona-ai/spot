import * as SunCalc from 'suncalc'

// Blue hour: sole tra -4° e -8° sotto l'orizzonte.
SunCalc.addTime(-4, 'blueMorningEnd', 'blueEveningStart')
SunCalc.addTime(-8, 'blueMorningStart', 'blueEveningEnd')

export interface LightTimes {
  goldenStart: Date
  sunset: Date
  blueStart: Date
  blueEnd: Date
  sunrise: Date
}

export function lightTimes(lat: number, lng: number, date = new Date()): LightTimes {
  const t = SunCalc.getTimes(date, lat, lng) as unknown as Record<string, Date>
  return {
    sunrise: t.sunrise,
    goldenStart: t.goldenHour,
    sunset: t.sunset,
    blueStart: t.blueEveningStart,
    blueEnd: t.blueEveningEnd,
  }
}

export function fmtTime(d: Date | undefined, timeZone?: string) {
  if (!d || isNaN(d.getTime())) return '—'
  return new Intl.DateTimeFormat('it-IT', { hour: '2-digit', minute: '2-digit', timeZone }).format(d)
}

export const deviceTz = () => Intl.DateTimeFormat().resolvedOptions().timeZone
