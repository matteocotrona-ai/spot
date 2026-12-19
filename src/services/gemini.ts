import { getSetting } from '@/storage/localDb'

const API = 'https://generativelanguage.googleapis.com/v1beta'
export const DEFAULT_MODEL = 'gemini-flash-latest'

export class AiError extends Error {}

async function keyAndModel() {
  const key = await getSetting('geminiKey')
  if (!key) throw new AiError('Manca la chiave Gemini: aggiungila in Impostazioni.')
  const model = (await getSetting('geminiModel')) || DEFAULT_MODEL
  return { key, model }
}

type Part = { text: string } | { inline_data: { mime_type: string; data: string } }

/** Chiamata a Gemini che restituisce JSON (testo da validare con zod) */
export async function generateJson(parts: Part[], temperature = 0.2): Promise<unknown> {
  const { key, model } = await keyAndModel()
  let res: Response
  try {
    res = await fetch(`${API}/models/${model}:generateContent`, {
    method: 'POST',
    signal: AbortSignal.timeout(90000),
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify({
      contents: [{ role: 'user', parts }],
      generationConfig: { responseMimeType: 'application/json', temperature },
    }),
    })
  } catch (e) {
    if ((e as Error).name === 'TimeoutError') throw new AiError('Gemini non ha risposto in 90 secondi. Riprova, magari con una connessione migliore.')
    throw new AiError('Gemini non è raggiungibile: controlla la connessione e riprova.')
  }
  if (!res.ok) {
    const body = await res.text()
    let detail = ''
    try {
      detail = JSON.parse(body)?.error?.message ?? ''
    } catch {
      /* risposta non JSON */
    }
    if (res.status === 429) throw new AiError('Limite gratuito di Gemini raggiunto per ora. Riprova tra qualche minuto.')
    if ((res.status === 400 || res.status === 403) && /API key|API_KEY/.test(body)) throw new AiError('La chiave Gemini non è valida. Controllala in Impostazioni.')
    if (res.status === 404) throw new AiError(`Il modello "${model}" non esiste più. Premi "Verifica" in Impostazioni per sceglierne uno.`)
    throw new AiError(`Gemini ha risposto con errore ${res.status}${detail ? `: ${detail}` : '.'}`)
  }
  const data = await res.json()
  const text: string | undefined = data?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? '').join('')
  if (!text) throw new AiError('Gemini non ha restituito una risposta. Riprova con un’altra foto.')
  try {
    const clean = text.replace(/^[\s\S]*?```json\s*|```[\s\S]*$/g, '').trim()
    const start = clean.search(/[[{]/)
    return JSON.parse(start > 0 ? clean.slice(start) : clean)
  } catch {
    throw new AiError('La risposta di Gemini non era leggibile. Riprova.')
  }
}

/** Verifica la chiave e sceglie il modello Flash più recente disponibile */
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
  if (names.includes(DEFAULT_MODEL)) return DEFAULT_MODEL
  const flash = names.filter((n) => /flash/.test(n) && !/lite|image|tts|live|exp|preview/.test(n)).sort().reverse()
  if (!flash.length) throw new AiError('Nessun modello Flash disponibile con questa chiave.')
  return flash[0]
}
