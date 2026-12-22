# PrintsStocks — Shopify-tema

Eget Shopify-tema för **PrintsStocks** (`https://printsstocks.myshopify.com`), uppbyggt med fokus på en enhetlig design mellan kollektions- och söksidor, enkel navigation och spårning via Google Tag Manager.


## Vad som är implementerat
* **Eget tema & layout:** Anpassade sektioner för header, footer, kollektion (`/collections/all`), sök (`/search`) och 404-sida, med liknande rutnät och kortstruktur på både kollektions- och söksidan.
* **Navigation & sök:** Förstoringsglas i headern som leder till produktsök (`/search?type=product`) samt sökformulär på kollektionssidan som använder Shopifys inbyggda `/search`-flöde.
* **Footer:** Företagsinfo (svenskt företag, AI-genererade prints, pappers- och tryckinfo), menyer, betalningsikoner samt ett lokalt demoversion-formulär för veckobrev (skickar ingen data externt).
* **GTM & GA4:** Container `GTM-TMZ3BG78` är kopplad i `layout/theme.liquid` och vidarebefordrar data till GA4-flödet `G-H4R2YKF4VQ`.

* **Dynamiskt urval av utvalda posters (`sections/featured-collection.liquid`):** Egen integration med Liquid och JavaScript (Fisher-Yates shuffle) som hämtar upp till 50 produkter från vald kollektion, blandar dem slumpmässigt vid sidladdning och visar max 6 stycken i ett 3x2-rutnät (med CSS-döljning av överflödiga kort för att undvika att sidan hoppar innan skriptet körs).
* **Ajax-varukorg & toast-notis (`snippets/cart-toast.liquid`):** Egen integration mot Shopifys Cart API (`/cart/add.js` och `/cart.js`) som låter kunden lägga till produkter utan att lämna sidan. Uppdaterar antalet på varukorgsikonen i headern direkt och visar en tillfällig toast-notis med länk till varukorgen (som automatiskt försvinner efter 3,2 sekunder).
## Senaste uppdateringar (Backend / Adminverktyg)

* **Bulk-uppdatering av priser:** Implementerat stöd för att ändra flera produktpriser samtidigt via `POST /api/variants/prices/bulk`. Ändrade rader markeras automatiskt i gränssnittet och kan sparas med knappen **Spara alla ändringar**. Möjligheten att uppdatera priser en och en (`POST /api/variants/:variantId/price`) finns kvar.
* **Aktivitetsloggning:** Lagt till automatisk loggning av samtliga API-händelser (produkthämtning, enskilda prisändringar, bulk-uppdateringar och fel) med tidsstämpel, åtgärd, status och detaljer.
* **Egen loggvy & navigering:** Skapat en HTML-vy på `/logs` (med knapp **"Visa loggar"** i adminverktyget) samt en JSON-endpoint på `/api/logs` för inspektion av loggdata. HTML-innehåll escapas för att förhindra trasig layout och XSS.
* **Driftsäker logghantering för molnmiljöer:** Implementerat fallback i `writeLogsSafe`/`readLogs` så att loggarna i första hand skrivs till `logs.json`, men automatiskt faller tillbaka till OS temp-mapp (`/tmp/printsstocks-logs.json`) och minne (`memoryLogs`) om servern körs på ett skrivskyddat filsystem (`EROFS`).


## Verifiering av spårning
* Live-trafik och händelser (`page_view`, `scroll`, `user_engagement`, `form_start`, `form_submit`, `session_start`) är verifierade i **GA4 → Realtid**.
* Skärmdump från Realtid finns i root mappen som underlag vid inlämning (notera att statusrutan under flödesinformation kan släpa efter trots aktiv realtidsdata).


## Miljövariabler (`.env` / Hosting)
Lägg in följande variabler i din lokala `.env`-fil (i `shopify-app/`) samt i miljöinställningarna på din hostingplattform:

* `SHOPIFY_STORE` – butikens domän, t.ex. `din-butik.myshopify.com`
* `SHOPIFY_API_VERSION` – version av Shopify Admin API som används
* `SHOPIFY_ACCESS_TOKEN` – Admin API-token med behörighet att läsa och uppdatera produkter/varianter
* `PORT` *(valfritt)* – port som Express lyssnar på (fallback `3000` lokalt)

> **OBS:** Lägg aldrig in `.env` eller `logs.json` i versionshanteringen (båda ska ligga i `.gitignore`).

## Deploy av backend (`shopify-app`)

1. Koppla huvudrepot (`main`) i din hostingtjänst för Node/Express-tjänster (inte en `/tree/...`-URL till undermappen).
2. Ange **`shopify-app`** som *Root Directory* / undermapp.
3. Konfigurera bygg- och startkommandon:
   * **Build Command:** `npm install`
   * **Start Command:** `node server.js`
4. Sätt miljövariablerna ovan i plattformens dashboard och starta om/deploya.
5. Verifiera genom att öppna `/` (adminverktyget), göra en enskild eller bulk-prisändring och kontrollera loggarna på `/logs` samt `/api/logs`.