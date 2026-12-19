import { getSetting, setSetting } from '@/storage/localDb'

const API = 'https://generativelanguage.googleapis.com/v1beta'
export const DEFAULT_MODEL = 'gemini-flash-latest'
/** Modelli di riserva se quello principale è sovraccarico (503) o al limite (429) */
const FALLBACKS = ['gemini-flash-latest', 'gemini-2.5-flash', 'gemini-flash-lite-latest', 'gemini-2.5-flash-lite', 'gemini-2.0-flash']

export class AiError extends Error {}

type Part = { text: string } | { inline_data: { mime_type: string; data: string } }

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

async function modelsToTry(): Promise<string[]> {
  const main = (await getSetting('geminiModel')) || DEFAULT_MODEL
  const known = (await getSetting('geminiModels')).split(',').filter(Boolean)
  const pool = known.length ? FALLBACKS.filter((m) => known.includes(m)).concat(known.filter((m) => !FALLBACKS.includes(m))) : FALLBACKS
  return [main, ...pool.filter((m) => m !== main)].slice(0, 4)
}

/** Chiamata a Gemini che restituisce JSON (testo da validare con zod). Riprova e cambia modello se Google è sovraccarico. */
export async function generateJson(parts: Part[], temperature = 0.2): Promise<unknown> {
  const key = await getSetting('geminiKey')
  if (!key) throw new AiError('Manca la chiave Gemini: aggiungila in Impostazioni.')
  const body = JSON.stringify({ contents: [{ role: 'user', parts }], generationConfig: { responseMimeType: 'application/json', temperature } })
  let lastBusy = ''

  for (const model of await modelsToTry()) {
    for (let attempt = 0; attempt < 2; attempt++) {
      let res: Response
      try {
        res = await fetch(`${API}/models/${model}:generateContent`, {
          method: 'POST',
          signal: AbortSignal.timeout(90000),
          headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
          body,
        })
      } catch (e) {
        if ((e as Error).name === 'TimeoutError') throw new AiError('Gemini non ha risposto in 90 secondi. Riprova, magari con una connessione migliore.')
        throw new AiError('Gemini non è raggiungibile: controlla la connessione e riprova.')
      }
      if (res.ok) return parseResponse(await res.json())

      const text = await res.text()
      let detail = ''
      try {
        detail = JSON.parse(text)?.error?.message ?? ''
      } catch {
        /* risposta non JSON */
      }
      if ((res.status === 400 || res.status === 403) && /API key|API_KEY/.test(text)) throw new AiError('La chiave Gemini non è valida. Controllala in Impostazioni.')
      if (res.status === 404) break // modello non disponibile: passa al prossimo
      if (res.status === 503 || res.status === 500 || res.status === 429) {
        lastBusy = res.status === 429 ? 'limite' : 'sovraccarico'
        if (attempt === 0 && res.status !== 429) await sleep(2500)
        else break
        continue
      }
      throw new AiError(`Gemini ha risposto con errore ${res.status}${detail ? `: ${detail}` : '.'}`)
    }
  }
  if (lastBusy === 'limite') throw new AiError('Hai raggiunto il limite gratuito di Gemini per ora. Riprova tra qualche minuto.')
  if (lastBusy) throw new AiError('I server di Gemini sono sovraccarichi in questo momento (ho provato anche i modelli di riserva). Riprova tra qualche minuto.')
  throw new AiError('Nessun modello Gemini disponibile. Premi "Verifica" in Impostazioni.')
}

function parseResponse(data: { candidates?: { content?: { parts?: { text?: string }[] }; finishReason?: string }[]; promptFeedback?: { blockReason?: string } }): unknown {
  const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('')
  if (!text) {
    const reason = data?.promptFeedback?.blockReason ?? data?.candidates?.[0]?.finishReason
    throw new AiError(reason ? `Gemini ha rifiutato la richiesta (${reason}). Prova con un’altra foto.` : 'Gemini non ha restituito una risposta. Riprova con un’altra foto.')
  }
  try {
    const clean = text.replace(/^[\s\S]*?```json\s*|```[\s\S]*$/g, '').trim()
    const start = clean.search(/[[{]/)
    return JSON.parse(start > 0 ? clean.slice(start) : clean)
  } catch {
    throw new AiError('La risposta di Gemini non era leggibile. Riprova.')
  }
}

/** Verifica la chiave, sceglie il modello Flash principale e ricorda quelli disponibili per le riserve */
export async function verifyKey(key: string): Promise<string> {
  if (!key) throw new AiError('Incolla prima la chiave Gemini.')
  let res: Response
  try {
    res = await fetch(`${API}/models?pageSize=200`, { headers: { 'x-goog-api-key': key }, signal: AbortSignal.timeout(15000) })
  } catch (e) {
    if ((e as Error).name === 'TimeoutError') throw new AiError('Gemini non risponde (15 s). Controlla la connessione e riprova.')
    throw new AiError('Gemini non è raggiungibile: controlla la connessione.')
  }
  if (!res.ok) throw new AiError(res.status === 400 || res.status === 403 ? 'Chiave non valida: ricopiala da Google AI Studio.' : `Gemini ha risposto con errore ${res.status}.`)
  const data = await res.json()
  const names: string[] = (data.models ?? [])
    .filter((m: { supportedGenerationMethods?: string[] }) => m.supportedGenerationMethods?.includes('generateContent'))
    .map((m: { name: string }) => m.name.replace('models/', ''))
  const flash = names.filter((n) => /flash/.test(n) && !/image|tts|live|audio|exp|preview|thinking/.test(n))
  await setSetting('geminiModels', flash.join(',')).catch(() => {})
  if (names.includes(DEFAULT_MODEL)) return DEFAULT_MODEL
  const best = flash.filter((n) => !/lite/.test(n)).sort().reverse()[0] ?? flash[0]
  if (!best) throw new AiError('Nessun modello Flash disponibile con questa chiave.')
  return best
}
