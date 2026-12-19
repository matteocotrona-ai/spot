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
  const res = await fetch(`${API}/models/${model}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify({
      contents: [{ role: 'user', parts }],
      generationConfig: { responseMimeType: 'application/json', temperature },
    }),
  })
  if (!res.ok) {
    const body = await res.text()
    if (res.status === 429) throw new AiError('Limite gratuito di Gemini raggiunto per ora. Riprova tra qualche minuto.')
    if (res.status === 400 && body.includes('API key')) throw new AiError('La chiave Gemini non è valida. Controllala in Impostazioni.')
    if (res.status === 404) throw new AiError(`Il modello "${model}" non esiste più. Premi "Verifica" in Impostazioni per sceglierne uno.`)
    throw new AiError(`Gemini ha risposto con errore ${res.status}.`)
  }
  const data = await res.json()
  const text: string | undefined = data?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? '').join('')
  if (!text) throw new AiError('Gemini non ha restituito una risposta. Riprova con un’altra foto.')
  try {
    return JSON.parse(text.replace(/^```json\s*|```$/g, ''))
  } catch {
    throw new AiError('La risposta di Gemini non era leggibile. Riprova.')
  }
}

/** Verifica la chiave e sceglie il modello Flash più recente disponibile */
export async function verifyKey(key: string): Promise<string> {
  const res = await fetch(`${API}/models?pageSize=200`, { headers: { 'x-goog-api-key': key } })
  if (!res.ok) throw new AiError('Chiave non valida o servizio non raggiungibile.')
  const data = await res.json()
  const names: string[] = (data.models ?? [])
    .filter((m: { supportedGenerationMethods?: string[] }) => m.supportedGenerationMethods?.includes('generateContent'))
    .map((m: { name: string }) => m.name.replace('models/', ''))
  if (names.includes(DEFAULT_MODEL)) return DEFAULT_MODEL
  const flash = names.filter((n) => /flash/.test(n) && !/lite|image|tts|live|exp|preview/.test(n)).sort().reverse()
  if (!flash.length) throw new AiError('Nessun modello Flash disponibile con questa chiave.')
  return flash[0]
}
