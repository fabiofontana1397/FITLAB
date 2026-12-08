# FitLab MCP — collegare ChatGPT, Claude, Gemini a FitLab

Server MCP **in sola lettura**: un'app di intelligenza artificiale, con il permesso dell'utente, legge i suoi dati FitLab
per rispondere a domande su piani, pasti, peso e allenamenti. Non può modificare nulla.

- **URL del connettore:** `https://mcsvqsnidtvxmujehspw.supabase.co/functions/v1/mcp`
- **Codice:** `supabase/functions/mcp/` (Edge Function, `verify_jwt = false`: verifica il token da sola)
- **Accesso:** OAuth 2.1 di Supabase Auth. Pagina di consenso nell'app web: `/oauth/consent` (`src/app/oauth/consent.tsx`)
- **Dati:** ogni lettura usa il token dell'utente, quindi valgono le policy RLS (`auth.uid() = user_id`)

## Strumenti

| Strumento | Cosa restituisce |
| --- | --- |
| `get_profile` | Obiettivo, altezza, peso attuale e obiettivo, target kcal e macro in vigore, data di oggi |
| `get_diet_plan` | Piano alimentare: mesi, target, pasti per giorno con alimenti, quantità e alternative (`month`, `weekday` opzionali) |
| `get_training_plan` | Piano di allenamento: mesi, giorni, esercizi con serie, ripetizioni, recupero, RIR, progressione settimanale |
| `get_food_log` | Pasti tracciati per giorno con kcal e macro, totali e media (max 92 giorni) |
| `get_body_metrics` | Peso e misure nel periodo, con variazione di peso |
| `get_workout_log` | Serie registrate, esercizi completati e altre attività |

## Attivazione (una volta, dalla dashboard Supabase)

1. **Authentication → OAuth Server**: attiva OAuth 2.1 Server, *Authorization path* = `/oauth/consent`, attiva *Dynamic client registration*.
2. **Authentication → URL Configuration**: *Site URL* = `https://fitlab-training.vercel.app` (il dominio web dove gira `/oauth/consent`).
3. Pubblica su Vercel la versione dell'app che contiene `/oauth/consent`.

I JWT del progetto usano già chiavi asimmetriche (ES256), richieste per verificare i token OAuth.

## Come lo collega un utente

- **ChatGPT**: Impostazioni → App e connettori → (modalità sviluppatore) Crea connettore → incolla l'URL → Accedi con FitLab.
- **Claude**: Impostazioni → Connettori → Aggiungi connettore personalizzato → incolla l'URL.
- **Gemini CLI / altri client MCP**: aggiungi un server MCP HTTP con l'URL; al primo uso si apre il login FitLab.

Alla prima connessione si apre la pagina "Collega FitLab": l'utente accede, vede cosa potrà leggere e sceglie Consenti o
Non consentire. Le app autorizzate si possono revocare da Supabase (Authentication → OAuth Apps).
