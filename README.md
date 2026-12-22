# PrintsStocks — Shopify-tema

Eget Shopify-tema för **PrintsStocks** (`https://printsstocks.myshopify.com`), uppbyggt med fokus på en enhetlig design mellan kollektions- och söksidor, enkel navigation och spårning via Google Tag Manager.

## Vad som är implementerat
* **Eget tema & layout:** Anpassade sektioner för header, footer, kollektion (`/collections/all`), sök (`/search`) och 404-sida, med liknande rutnät och kortstruktur på både kollektions- och söksidan.
* **Navigation & sök:** Förstoringsglas i headern som leder till produktsök (`/search?type=product`) samt sökformulär på kollektionssidan som använder Shopifys inbyggda `/search`-flöde.
* **Footer:** Företagsinfo (svenskt företag, AI-genererade prints, pappers- och tryckinfo), menyer, betalningsikoner samt ett lokalt demoversion-formulär för veckobrev (skickar ingen data externt).
* **GTM & GA4:** Container `GTM-TMZ3BG78` är kopplad i `layout/theme.liquid` och vidarebefordrar data till GA4-flödet `G-H4R2YKF4VQ`.
* **Dynamiskt urval av utvalda posters (`sections/featured-collection.liquid`):** Egen integration med Liquid och JavaScript (Fisher-Yates shuffle) som hämtar upp till 50 produkter från vald kollektion, blandar dem slumpmässigt vid sidladdning och visar max 6 stycken i ett 3x2-rutnät (med CSS-döljning av överflödiga kort för att undvika att sidan hoppar innan skriptet körs).
* **Ajax-varukorg & toast-notis (`snippets/cart-toast.liquid`):** Egen integration mot Shopifys Cart API (`/cart/add.js` och `/cart.js`) som låter kunden lägga till produkter utan att lämna sidan. Uppdaterar antalet på varukorgsikonen i headern direkt och visar en tillfällig toast-notis med länk till varukorgen (som automatiskt försvinner efter 3,2 sekunder).

## Verifiering av spårning
* Live-trafik och händelser (`page_view`, `scroll`, `user_engagement`, `form_start`, `form_submit`, `session_start`) är verifierade i **GA4 → Realtid**.
* Skärmdump från Realtid finns i root mappen som underlag vid inlämning (notera att statusrutan under flödesinformation kan släpa efter trots aktiv realtidsdata).