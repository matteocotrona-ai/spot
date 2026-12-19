import { z } from 'zod'
import { distanceM } from '@/lib/maps'
import { generateJson } from './gemini'
import { geocode } from './geocode'

const Candidate = z.object({
  nome: z.string(),
  landmark: z.string().catch(''),
  perche: z.string().catch(''),
  luce_migliore: z.string().catch(''),
  variante: z.enum(['giorno', 'notte', 'candid']).catch('giorno'),
  accessibilita: z.enum(['pubblico', 'privato', 'pagamento']).catch('pubblico'),
  lat: z.number(),
  lng: z.number(),
  query_ricerca: z.string().catch(''),
  hashtag: z.string().catch(''),
})

export type Candidate = z.infer<typeof Candidate> & { coordFonte: 'osm' | 'ai' }

export async function proposeSpots(citta: string, esclusi: string[], quanti: number, onProgress?: (fatto: number, totale: number) => void): Promise<{ candidati: Candidate[]; timezone: string }> {
  const raw = await generateJson(
    [
      {
        text: `Proponi ${quanti} spot fotografici a ${citta} per un archivio personale di foto street/travel verticali 9:16 con outfit streetwear.
Ogni spot deve avere UN solo elemento iconico e riconoscibile sullo sfondo, spazio per una persona di spalle o in camminata a corpo intero, e un punto preciso dove mettersi.
Preferisci luoghi pubblici e gratuiti. Includi anche spot meno ovvi ma riconoscibili. Evita questi già presenti: ${esclusi.join(', ') || 'nessuno'}.
Rispondi solo con JSON: {"timezone": string IANA, "candidati": [{"nome": string (nome breve del punto di scatto), "landmark": string, "perche": string (una frase), "luce_migliore": string, "variante": "giorno"|"notte"|"candid", "accessibilita": "pubblico"|"privato"|"pagamento", "lat": number, "lng": number (punto dove stare, il più preciso possibile), "landmark": string (nome ufficiale in inglese), "query_ricerca": string (parole chiave in inglese per cercare foto simili, es. "tower bridge night street style back view"), "hashtag": string (hashtag Instagram più usato per il landmark, senza #)}]}
Testi in italiano.`,
      },
    ],
    0.6,
  )
  const parsed = z.object({ timezone: z.string().catch(''), candidati: z.array(Candidate) }).safeParse(raw)
  if (!parsed.success) throw new Error('Gemini ha restituito una lista incompleta. Riprova.')
  const out: Candidate[] = []
  onProgress?.(0, parsed.data.candidati.length)
  for (const c of parsed.data.candidati) {
    const osm = await geocode(`${c.landmark || c.nome}, ${citta}`)
    // Uso OpenStreetMap solo se è vicino all'ipotesi dell'AI (stesso posto)
    if (osm && distanceM(osm, c) < 1500) out.push({ ...c, ...(distanceM(osm, c) > 400 ? osm : {}), coordFonte: 'osm' })
    else out.push({ ...c, coordFonte: 'ai' })
    onProgress?.(out.length, parsed.data.candidati.length)
  }
  return { candidati: out, timezone: parsed.data.timezone }
}
