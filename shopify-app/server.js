import dotenv from "dotenv";
import express from "express";

dotenv.config();

const { SHOPIFY_STORE, SHOPIFY_API_VERSION, SHOPIFY_ACCESS_TOKEN } = process.env;

if (!SHOPIFY_STORE || !SHOPIFY_API_VERSION || !SHOPIFY_ACCESS_TOKEN) {
  console.error("Saknar miljövariabler i .env (SHOPIFY_STORE, SHOPIFY_API_VERSION, SHOPIFY_ACCESS_TOKEN)");
  process.exit(1);
}
const app = express();
const PORT = process.env.PORT || 3000;
const baseUrl = `https://${SHOPIFY_STORE}/admin/api/${SHOPIFY_API_VERSION}`;

app.use(express.json());

 
 function getNextPageUrl(linkHeader) {
  if (!linkHeader) return null;
  const match = linkHeader.match(/<([^>]+)>;\s*rel="next"/);
  return match ? match[1] : null;
 }

async function shopifyFetch(endpoint, options = {}) {
    const url = endpoint.startsWith("http") ? endpoint : `${baseUrl}${endpoint}`;     
    const response = await fetch(url, {
            ...options,
            headers: {
            "X-Shopify-Access-Token": SHOPIFY_ACCESS_TOKEN,
            "Content-Type": "application/json",
            ...(options.headers || {}),
        },
    });

    console.log("Status:", response.status);

    if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Shopify API-fel (${response.status}): ${errorText}`);
       
    }
    return response;
}

app.get("/api/products", async (requestAnimationFrame, res) => {
    try {
        const response = await shopifyFetch("/products.json?limit=5");
        const data = await response.json();
        const nextUrl = getNextPageUrl(response.headers.get("link"));
        res.json({
            products: data.products ?? [],
            nextUrl,
    });
    } catch (error) {
    console.error(error);
    res.status(500).json({ error: error.message });
    }
});

app.post("/api/variants/:variantId/price", async (req ,res) => {
    const { variantId } = req.params;
    const { price } = req.body;
    
    if (!price || Number.isNaN(Number(price))) {
        return res.status(400).json({ error: "Ange ett giltigt pris." });
    }
    try {
        const response = await shopifyFetch(`/variants/${variantId}.json`, {
            method: "PUT",
            body: JSON.stringify({
                variant: {
                    id: Number(variantId),
                    price: String(price),
                },
            }),
    });

    const data = await response.json();
    res.json({ message: "Pris uppdaterat!", variant: data.variant });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: error.message });
  }
});

app.get("/", (req, res) => {
  res.send(`
    <!doctype html>
    <html lang="sv">
    <head>
      <meta charset="utf-8" />
      <title>PrintsStocks – Adminverktyg</title>
      <style>
        body { font-family: system-ui, sans-serif; max-width: 800px; margin: 2rem auto; padding: 0 1rem; }
        table { width: 100%; border-collapse: collapse; margin-top: 1rem; }
        th, td { border-bottom: 1px solid #ddd; padding: 0.6rem; text-align: left; }
        input { width: 90px; padding: 0.3rem; }
        button { padding: 0.35rem 0.7rem; cursor: pointer; }
        #status { margin-top: 1rem; font-weight: bold; }
      </style>
    </head>
    <body>
      <h1>PrintsStocks – Produkthantering</h1>
      <p>Hämtar posters via Shopify Admin API och låter dig uppdatera pris direkt.</p>
      <div id="status">Laddar produkter...</div>
      <table>
        <thead>
          <tr><th>Poster</th><th>Variant ID</th><th>Nuvarande pris</th><th>Nytt pris</th><th>Åtgärd</th></tr>
        </thead>
        <tbody id="product-list"></tbody>
      </table>

      <script>
        async function loadProducts() {
          const statusEl = document.getElementById("status");
          const tbody = document.getElementById("product-list");
          try {
            const res = await fetch("/api/products");
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || "Kunde inte hämta produkter");

            statusEl.textContent = "Visar " + data.products.length + " produkter.";
            tbody.innerHTML = "";

            data.products.forEach((product) => {
              const variant = product.variants?.[0];
              if (!variant) return;

              const tr = document.createElement("tr");
              tr.innerHTML = \`
                <td>\${product.title}</td>
                <td>\${variant.id}</td>
                <td id="price-\${variant.id}">\${variant.price} kr</td>
                <td><input type="number" step="0.01" id="input-\${variant.id}" value="\${variant.price}" /></td>
                <td><button onclick="updatePrice(\${variant.id})">Spara pris</button></td>
              \`;
              tbody.appendChild(tr);
            });
          } catch (err) {
            statusEl.textContent = "Fel: " + err.message;
          }
        }

        async function updatePrice(variantId) {
          const statusEl = document.getElementById("status");
          const rawPrice = document.getElementById("input-" + variantId).value;
          const cleanPrice = String(rawPrice).replace(",", ".").trim();

          const res = await fetch("/api/variants/" + variantId + "/price", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ price: cleanPrice }),
          });
          const data = await res.json();

          if (res.ok) {
            document.getElementById("price-" + variantId).textContent = data.variant.price + " kr";
            statusEl.textContent = "Uppdaterade priset till " + data.variant.price + " kr!";
          } else {
            statusEl.textContent = "Fel: " + (data.error || "Kunde inte uppdatera");
          }
        }

        loadProducts();
      </script>
    </body>
    </html>
  `);
});

app.listen(PORT, () => {
  console.log(`Servern körs på http://localhost:${PORT}`);
});