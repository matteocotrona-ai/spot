import { z } from 'zod'
import { blobToBase64 } from '@/lib/images'
import { generateJson } from './gemini'

const str = z.string().catch('')
const bool = z.preprocess((v) => (typeof v === 'string' ? v.toLowerCase() === 'true' || v.toLowerCase() === 'si' : v), z.boolean()).catch(true)

export const AnalysisSchema = z.object({
  accettata: bool,
  persona: bool,
  luogo_scritto: str,
  motivi_scarto: z.array(z.string()).catch([]),
  avvisi: z.array(z.string()).catch([]),
  luogo: z.object({
    nome: str,
    citta: str,
    landmark: str,
    sicurezza: z.enum(['alta', 'media', 'bassa']).catch('bassa'),
    accessibilita: z.enum(['pubblico', 'privato', 'pagamento']).catch('pubblico'),
    timezone: str,
  }).catch({ nome: '', citta: '', landmark: '', sicurezza: 'bassa', accessibilita: 'pubblico', timezone: '' }),
  variante: z.enum(['giorno', 'notte', 'candid']).catch('giorno'),
  luce: z.enum(['giorno', 'golden', 'tramonto', 'blue', 'notte']).catch('giorno'),
  posa: z.enum(['spalle', 'camminata', 'candid', 'profilo']).catch('spalle'),
  posizione_fotografo: str,
  posizione_soggetto: str,
  focale: z.enum(['0.5x', '1x', '2x', '3x', '5x']).catch('1x'),
  esposizione: str,
  orario_ideale: str,
  colori_outfit: str,
  outfit: z.object({ capo: str, fit: str, grafica: str, sneakers: str }).catch({ capo: '', fit: '', grafica: '', sneakers: '' }),
  checklist_30s: z.array(z.string()).catch([]),
  difetti: z.array(z.string()).catch([]),
})

export type Analysis = z.infer<typeof AnalysisSchema>

const PROMPT = `Sei il filtro qualità e il direttore della fotografia di un archivio personale di foto street/travel con outfit streetwear.
Analizza la foto allegata e rispondi SOLO con un oggetto JSON con questa forma esatta:
{
 "accettata": boolean,
 "persona": boolean (true se nella foto c'è almeno una persona in posa),
 "luogo_scritto": string (se è uno screenshot: il luogo scritto nel post, cioè il tag posizione sotto il nome utente, la didascalia o gli hashtag di luogo, copiato così com'è; altrimenti ""),
 "motivi_scarto": string[],
 "avvisi": string[],
 "luogo": {"nome": string, "citta": string, "landmark": string (nome ufficiale in inglese, es. "Tower Bridge"), "sicurezza": "alta"|"media"|"bassa", "accessibilita": "pubblico"|"privato"|"pagamento", "timezone": string (IANA, es. "Europe/Rome")},
 "variante": "giorno"|"notte"|"candid",
 "luce": "giorno"|"golden"|"tramonto"|"blue"|"notte",
 "posa": "spalle"|"camminata"|"candid"|"profilo",
 "posizione_fotografo": string,
 "posizione_soggetto": string,
 "focale": "0.5x"|"1x"|"2x"|"3x"|"5x" (obiettivo equivalente su iPhone),
 "esposizione": string (es. "-0.7 EV"),
 "orario_ideale": string,
 "colori_outfit": string (colori consigliati per stare in contrasto con QUESTO sfondo, e quali evitare),
 "outfit": {"capo": string, "fit": string, "grafica": string, "sneakers": string},
 "checklist_30s": string[] (3-5 controlli rapidi prima dello scatto),
 "difetti": string[]
}
Regole di stile dell'archivio:
- Verticale 9:16, pulita, moderna. Pose: di spalle, camminata che si allontana, candid o di profilo (es. telefono, ringhiera). NO pose frontali rigide.
- Corpo quasi intero con le scarpe visibili: l'outfit streetwear è protagonista.
- Sfondo: un solo elemento iconico e riconoscibile, pulito.
Scarta (accettata=false, con motivi brevi) se: luogo non riconoscibile; corpo tagliato male o scarpe tagliate/al buio; grafica posteriore coperta (zaino, capelli, braccio) o tagliata; outfit che si confonde con lo sfondo; luce illeggibile; posa frontale rigida; luogo chiaramente privato.
Spesso la foto è uno screenshot di Instagram, Pinterest o TikTok: ignora l'interfaccia dell'app (icone, testo, barre) e valuta solo la foto. Non scartare per il formato se la foto dentro lo screenshot è verticale.
REGOLA PERSONA: le foto valide dell'archivio hanno sempre una persona in posa integrata nella scena. Se non c'è nessuna persona metti persona=false, accettata=false e come motivo "Nessuna persona: solo location" (compila comunque luogo, luce, posizione del fotografo e ottica).
Se sembra un fotomontaggio o un'immagine generata, NON scartare: aggiungi un avviso.
variante: "candid" se la posa è candid/profilo; altrimenti "giorno" o "notte" (sera, tramonto, blue hour = "notte").
Tutti i testi in italiano, brevi e pratici. Se non sei sicuro del luogo usa sicurezza "bassa" e lascia "nome" con la tua ipotesi migliore.`

export async function analyzePhoto(image: Blob, gps?: { lat: number; lng: number }): Promise<Analysis> {
  const data = await blobToBase64(image)
  const hint = gps ? `\nDai metadati GPS la foto è stata scattata esattamente a lat ${gps.lat.toFixed(5)}, lng ${gps.lng.toFixed(5)}: usalo per riconoscere il luogo e la città.` : ''
  const raw = await generateJson([{ text: PROMPT + hint }, { inline_data: { mime_type: image.type || 'image/jpeg', data } }])
  const parsed = AnalysisSchema.safeParse(Array.isArray(raw) ? raw[0] : raw)
  if (!parsed.success) throw new Error('La scheda restituita da Gemini è incompleta. Riprova.')
  return parsed.data
}

/** Tiene solo le foto (per indice) che rispettano lo stile dell'archivio */
export async function filterByStyle(images: Blob[]): Promise<number[]> {
  const parts: Parameters<typeof generateJson>[0] = [
    {
      text: `Ti mando ${images.length} foto numerate da 0. Tieni solo quelle adatte a un archivio di foto street/travel verticali con persona di spalle, in camminata o candid, corpo intero con scarpe visibili, outfit leggibile e un solo landmark riconoscibile sullo sfondo. Rispondi solo con JSON: {"tenute": number[]}`,
    },
  ]
  for (const img of images) parts.push({ inline_data: { mime_type: img.type || 'image/jpeg', data: await blobToBase64(img) } })
  const raw = await generateJson(parts)
  return z.object({ tenute: z.array(z.number()) }).catch({ tenute: [] }).parse(raw).tenute
}
