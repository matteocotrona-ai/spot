# Spot — regista tascabile

App personale (PWA) per gli spot fotografici street/travel: mappa, schede con mini-regia, Planner Luce, Photo Walk, analisi foto con Gemini e scoperta di nuovi spot. Tutti i dati restano sul telefono (IndexedDB).

## Sviluppo

```bash
npm install
npm run dev
```

## Chiavi (in Impostazioni, dentro l'app)

- **Gemini**: gratuita su https://aistudio.google.com/apikey — serve per Aggiungi (analisi foto) e Scopri.
- **Flickr** (facoltativa): foto scattate vicino allo spot.
- **Unsplash** (facoltativa): foto da ricerca per parole chiave.

Le chiavi restano solo sul telefono e non finiscono nel backup ZIP.

## Pubblicazione su GitHub Pages

1. Crea un repository su GitHub e carica il progetto sul branch `main`.
2. La prima pubblicazione crea il ramo `gh-pages`; se Pages non si attiva da solo: Settings → Pages → Deploy from a branch → `gh-pages`.
3. Ogni push su `main` pubblica l'app su `https://<utente>.github.io/<repository>/`.
4. Sul telefono apri quell'indirizzo in Safari/Chrome → Condividi → **Aggiungi a Home**.

## Note

- Mappa: tile OpenStreetMap scurite via CSS (le tile scure CARTO ora richiedono una chiave).
- Backup: Impostazioni → Esporta backup ZIP (`spots.json` + cartella `photos/`).
