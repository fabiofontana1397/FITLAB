# Pubblicazione su App Store

Stato al 19 dicembre 2026. Il codice è pronto per la prima build: restano i passi che richiedono l'account Apple Developer.

## 1. Checklist

### Già fatto nel codice
- Bundle ID `com.fitlab.app`, widget `com.fitlab.app.widgets`, App Group `group.com.fitlab.app`.
- Accesso con Apple (obbligatorio perché c'è anche Google) ed "Elimina account" in Impostazioni.
- Termini, informativa privacy (con Google/Gemini e Resend dal 19/12/2026), consenso dati salute, app 18+.
- Testi dei permessi in italiano: Salute, fotocamera, foto. Rimossi i permessi non usati (microfono, sensori di movimento).
- `ITSAppUsesNonExemptEncryption = false`: niente domanda sulla crittografia a ogni build.
- `eas.json`: build `production` con numero di build automatico, `submit` con l'Apple ID di FitLab.
- Coach AI: nessun accesso dall'app e risposte locali senza crediti (`EXPO_PUBLIC_AI_COACH` spento). Area admin protetta dal controllo `app_admins` lato server.

- Notifiche nell'app nativa: promemoria locali programmati sul telefono (pasti, allenamento nei giorni della scheda, riepilogo della domenica, check-in), stessi testi e orari della versione web. Non serve la chiave APNs né il permesso push (`enableRemoteNotifications: false`).
- Funzioni prima solo web, ora anche nell'app nativa:
  - sticker per le storie Instagram disegnati con Skia (stesso codice di disegno del web, adattatore in `src/lib/share/sticker-canvas.native.ts`), copiati negli appunti o condivisi;
  - PDF (dieta, scheda, diario alimentare) creati come file e aperti nel foglio di condivisione (Salva su File, WhatsApp, Mail, Stampa);
  - widget iOS nativi per tutte le varianti della versione web: Calorie di oggi, Assunte e bruciate, Calorie e macro, Allenamento di oggi (Avvia), Prossimo pasto (Traccia, Ricetta);
  - foto delle ricette caricate dal sito pubblicato (`EXPO_PUBLIC_MEAL_IMAGE_BASE_URL` facoltativa).
- Verificato il 19/12/2026: typecheck e lint senza errori, bundle iOS e web compilati, `expo prebuild` iOS riuscito (entitlement Sign in with Apple, HealthKit, App Group; widget generato).

### Variabili da impostare su EAS prima della build
Il file `.env` non è nel repository: senza queste variabili l'app nativa si blocca all'avvio. Usare gli stessi valori di Vercel (`eas env:create --environment production`):
`EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`, `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID`, `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`. Non servono nell'app nativa: `EXPO_PUBLIC_VAPID_PUBLIC_KEY`, `EXPO_PUBLIC_SOCIAL_LOGIN_WEB`; `EXPO_PUBLIC_AI_COACH` va lasciata spenta.

### Configurazioni che richiedono l'account Apple (dopo l'iscrizione)
- Sign in with Apple su Supabase: chiave `.p8`, Key ID e Team ID, come in `docs/SOCIAL-LOGIN.md` (anche i segreti per la revoca all'eliminazione dell'account).

### Da fare (in ordine)
1. **Apple Developer Program** come persona fisica con l'Apple ID di FitLab (99 $/anno). Annotare il Team ID.
2. ~~**Gemini a pagamento.**~~ Fatto il 19/12/2026: fatturazione attiva sul progetto Google AI Studio di FitLab, con credito prepagato e tetto di spesa mensile basso (i termini della Gemini API richiedono i servizi a pagamento per gli utenti UE/SEE, Svizzera e Regno Unito).
3. **App Store Connect → Nuova app**: piattaforma iOS, nome, lingua principale italiano, bundle ID `com.fitlab.app`, SKU `fitlab-ios`. Annotare l'Apple ID numerico dell'app (ascAppId).
4. **Prima build e TestFlight**:
   ```
   npx eas-cli login
   npx eas-cli build -p ios --profile production
   npx eas-cli submit -p ios --profile production
   ```
   EAS crea certificati, profili e capability (HealthKit, Sign in with Apple, App Group) e chiede Team ID e ascAppId la prima volta. Le variabili `EXPO_PUBLIC_*` vanno impostate anche su EAS (`eas env`), non solo in `.env`.
5. **Prova su iPhone da TestFlight**: accesso Apple e Google, Salute, widget, codice a barre, foto del piatto, eliminazione account, tema chiaro/scuro, Liquid Glass.
6. **Account demo per i revisori** (email e password inventate, profilo già compilato con un piano attivo). Lo crei tu dall'app.
7. **Scheda dello Store** (testi sotto), screenshot 6,9″ (1320 × 2868), etichette privacy, classificazione per età, invio in revisione.

## 2. Scheda dello Store

**Categoria:** Salute e fitness (secondaria: Cibi e bevande) · **Prezzo:** gratis · **Età:** compilare il questionario di Apple (informazioni mediche o di benessere: sì, lievi; tutto il resto: no). L'accesso ai soli maggiorenni resta garantito dalla dichiarazione nel consenso.

**URL privacy:** https://fitlab-training.vercel.app/legal?doc=privacy
**URL supporto:** https://fitlab-training.vercel.app (email di contatto: fitlab.build.your.best@gmail.com)
**Copyright:** 2026 Fabio Fontana

### Italiano
- **Nome (max 30):** FitLab: Dieta e Allenamento
- **Sottotitolo (max 30):** Calorie, macro e piani mirati
- **Parole chiave (max 100):** calorie,dieta,macro,palestra,nutrizione,dimagrire,massa,proteine,barcode,scheda,peso,fitness
- **Testo promozionale (max 170):** Fotografa il piatto e FitLab stima calorie e macro in pochi secondi. Oppure scansiona il codice a barre.
- **Descrizione:**

  FitLab ti aiuta a mangiare e allenarti con un metodo chiaro, senza complicazioni.

  PIANI SU MISURA
  Rispondi a qualche domanda e FitLab crea il tuo piano alimentare e di allenamento, mese per mese, in base a obiettivo, livello e preferenze. Hai già una scheda o una dieta? Caricala da foto o file, oppure imposta tu calorie e macro.

  TRACCIA IN POCHI SECONDI
  Cerca un alimento, scansiona il codice a barre o fotografa il piatto: calorie e macro si aggiornano subito. Ogni prodotto ha un punteggio che indica quanto è salutare.

  ALLENAMENTO SEMPLICE
  La seduta del giorno con esercizi, serie e recuperi. Segnala come fatta e vedi le calorie bruciate.

  PROGRESSI CHIARI
  Peso, misure e foto in grafici leggibili. Bilancio giornaliero tra calorie assunte e bruciate, anche con i dati di Apple Salute.

  WIDGET
  Deficit o surplus e macro della giornata sulla Home e sulla schermata di blocco.

  FitLab è gratuita. I contenuti sono di carattere generale e non sostituiscono il parere di un medico o di un nutrizionista. Riservata ai maggiorenni.

### English
- **Name:** FitLab: Diet & Workout
- **Subtitle:** Calories, macros & your plan
- **Keywords:** calorie,counter,diet,macro,meal,plan,gym,nutrition,weight,loss,protein,barcode,tracker,bulk
- **Promotional text:** Snap your plate and FitLab estimates calories and macros in seconds. Or scan the barcode.
- **Description:** same structure as the Italian one (Custom plans · Track in seconds · Simple workouts · Clear progress · Widgets), ending with: "FitLab is free. Its content is general and does not replace advice from a doctor or dietitian. For adults only."

## 3. Etichette privacy (App Store Connect → Privacy dell'app)

Tracciamento: **No**. Nessun dato usato per pubblicità.

| Tipo di dato | Raccolto | Collegato all'utente | Scopo |
|---|---|---|---|
| Nome, email | Sì | Sì | Funzionalità app |
| Salute (peso, misure, condizioni) | Sì | Sì | Funzionalità app |
| Fitness (allenamenti, passi, calorie) | Sì | Sì | Funzionalità app |
| Foto (progresso, profilo, pasti) | Sì | Sì | Funzionalità app |
| Altri contenuti utente (schede/diete caricate, messaggi al coach) | Sì | Sì | Funzionalità app |
| ID utente | Sì | Sì | Funzionalità app |

Verificare prima dell'invio se l'app manda log di errore a un servizio esterno: in quel caso aggiungere "Diagnostica".

## 4. Note per la revisione (App Review Information)

> FitLab is a free wellness app (Italian and English). Sign in with the demo account below, or with Sign in with Apple. The onboarding questionnaire creates a nutrition and training plan; plans are generated with deterministic safety rules (minimum calories, capped deficit/surplus) and are not generated for minors, pregnancy, breastfeeding or medical conditions. The app shows a health disclaimer and is not a medical device. HealthKit is read-only (steps and active/resting energy) to estimate calories burned. Account deletion: Menu (top right) → Impostazioni → Elimina account.
>
> Demo account: [email] / [password]

## 5. Rischi di rifiuto più comuni

- **Linea guida 5.1.1 (dati):** informativa e permessi devono coprire ogni dato inviato a terzi. Aggiornare `src/lib/legal/content.ts` e queste etichette a ogni nuovo fornitore.
- **1.4.1 (salute):** non promettere risultati né usare termini medici nella scheda.
- **2.1 (completezza):** nessuna funzione "in arrivo" o schermata vuota nella build inviata.
- **4.2 (funzionalità minima):** la build deve essere nativa, non una pagina web impacchettata (con Expo è nativa).
