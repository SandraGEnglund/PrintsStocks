import dotenv from "dotenv";
import express from "express";
import fs from "fs";
import path from "path";
import os from "os";

const LOG_FILE = path.resolve("logs.json");
const FALLBACK_LOG_FILE = path.join(os.tmpdir(), "printsstocks-logs.json");
let memoryLogs = [];

function writeLogsSafe(logs) {
  const trimmed = logs.slice(0, 500);
  memoryLogs = trimmed;

  for (const target of [LOG_FILE, FALLBACK_LOG_FILE]) {
    try {
      fs.writeFileSync(target, JSON.stringify(trimmed, null, 2));
      return;
    } catch {
    
    }
  }
}

function readLogs() {
  for (const target of [LOG_FILE, FALLBACK_LOG_FILE]) {
    try {
      if (fs.existsSync(target)) {
        const parsed = JSON.parse(fs.readFileSync(target, "utf8"));
        if (Array.isArray(parsed)) {
          memoryLogs = parsed;
          return parsed;
        }
      }
    } catch {

    }
  }
  return memoryLogs;
}

function addLog(entry) {
  const logs = readLogs();
  logs.unshift({
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp: new Date().toISOString(),
    ...entry,
  });
  writeLogsSafe(logs);

}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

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

app.get("/api/products", async (req, res) => {
    try {
        const response = await shopifyFetch("/products.json");
        const data = await response.json();
        const nextUrl = getNextPageUrl(response.headers.get("link"));

      addLog({
        action: "fetch_products",
        status: "ok",
        details: { count: data.products?.length ?? 0 },
      });

      res.json({
          products: data.products ?? [],
          nextUrl,
      });
    } catch (error) {
    console.error(error);
    addLog({
      action: "fetch_products",
      status: "error",
      details: { error: error.message },
    });
    res.status(500).json({ error: error.message });
    }
});

app.post("/api/variants/:variantId/price", async (req ,res) => {
    const { variantId } = req.params;
    const { price } = req.body;
    
    if (!price || Number.isNaN(Number(price))) {
      addLog({
      action: "single_price_update",
      status: "error",
      details: { variantId, price, error: "Ogiltigt pris" },
    });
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

    addLog({
      action: "single_price_update",
      status: "ok",
      details: {
        variantId: Number(variantId),
        price: data.variant?.price ?? String(price),
      },
    });

    res.json({ message: "Pris uppdaterat!", variant: data.variant });
  } catch (error) {
    console.error(error);
    addLog({
      action: "single_price_update",
      status: "error",
      details: { variantId: Number(variantId), price, error: error.message },
    });
    res.status(500).json({ error: error.message });
  }
});

app.post("/api/variants/prices/bulk", async (req, res) => {
  const { updates } = req.body;

  if (!Array.isArray(updates) || updates.length === 0) {
    addLog({
      action: "bulk_price_update",
      status: "error",
      details: { error: "Inga priser att uppdatera" },
  }); 
    return res.status(400).json({ error: "Inga priser att uppdatera." });
  }

  const results = [];
  const errors = [];

  for (const item of updates) {
    const { variantId, price } = item;
    if (!variantId || !price || Number.isNaN(Number(price))) {
      errors.push({ variantId, error: "Ogiltigt pris." });
      continue;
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
      results.push(data.variant);
    } catch (error) {
      errors.push({ variantId, error: error.message });
    }
  }

  addLog({
    action: "bulk_price_update",
    status: errors.length === 0 ? "ok" : "partial_error",
    details: {
      requested: updates.length,
      updatedCount: results.length,
      errorCount: errors.length,
      updatedIds: results.map((v) => v.id),
      errors,
    },
  });

  res.json({
    message: `Uppdaterade ${results.length} av ${updates.length} priser.`,
    updated: results,
    errors,
  });
});

app.get("/api/logs", (req, res) => {
  res.json({ logs: readLogs() });
});

app.get("/logs", (req, res) => {
  const logs = readLogs();
  const rows = logs
    .map(
      (l) => `
        <tr>
          <td>${escapeHtml(l.timestamp)}</td>
          <td>${escapeHtml(l.action)}</td>
          <td>${escapeHtml(l.status)}</td>
          <td><pre style="margin:0;white-space:pre-wrap;">${escapeHtml(JSON.stringify(l.details ?? {}, null, 2))}</pre></td>
        </tr>`
    )
    .join("");

  res.send(`
    <!doctype html>
    <html lang="sv">
    <head>
      <meta charset="utf-8" />
      <title>PrintsStocks – Aktivitetslogg</title>
      <style>
        body { font-family: system-ui, sans-serif; max-width: 960px; margin: 2rem auto; padding: 0 1rem; }
        table { width: 100%; border-collapse: collapse; margin-top: 1rem; }
        th, td { border-bottom: 1px solid #ddd; padding: 0.5rem; text-align: left; vertical-align: top; font-size: 0.9rem; }
        a { color: #111; }
      </style>
    </head>
    <body>
      <h1>PrintsStocks – Logg</h1>
      <p><a href="/">← Tillbaka till produkthantering</a> · <a href="/api/logs">JSON</a></p>
      <table>
        <thead>
          <tr><th>Tidpunkt</th><th>Åtgärd</th><th>Status</th><th>Detaljer</th></tr>
        </thead>
        <tbody>${rows || '<tr><td colspan="4">Inga loggar ännu.</td></tr>'}</tbody>
      </table>
    </body>
    </html>
  `);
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

        #save-all-btn { background: #111; color: #fff; border: none; border-radius: 4px; margin-left: 1rem; }
        #save-all-btn:disabled { background: #999; cursor: not-allowed; }
        tr.is-changed { background-color: #fff8e1; }
        .toolbar { display: flex; align-items: center; justify-content: space-between; margin-top: 1rem; }
        #status { font-weight: bold; }
        .toolbar-actions { display: flex; align-items: center; gap: 0.5rem; }
        .logs-btn {
          display: inline-block;
          padding: 0.45rem 0.9rem;
          background: #f3f3f3;
          color: #111;
          border: 1px solid #ccc;
          border-radius: 4px;
          text-decoration: none;
          font-size: 0.9rem;
        }
        .logs-btn:hover { background: #e5e5e5; }
      </style>
    </head>
    <body>
      <h1>PrintsStocks – Produkthantering</h1>
      <p>Ändra pris på en eller flera posters och klicka på <strong>Spara alla ändringar</strong>.</p>

      <div class="toolbar">
        <div id="status">Laddar produkter...</div>
        <div class="toolbar-actions">
          <a href="/logs" class="logs-btn">Visa loggar</a>
          <button id="save-all-btn" onclick="saveAllChanges()" disabled>Spara alla ändringar (0)</button>
        </div>
      </div>

      <table>
        <thead>
          <tr><th>Poster</th>
          <th>Variant ID</th>
          <th>Nuvarande pris</th>
          <th>Nytt pris</th>
          <th>Enskild</th></tr>
        </thead>
        <tbody id="product-list"></tbody>
      </table>

      <script>
      function getChangedUpdates() {
          const inputs = document.querySelectorAll(".price-input");
          const updates = [];

          inputs.forEach((input) => {
            const original = Number(input.dataset.originalPrice);
            const currentRaw = String(input.value).replace(",", ".").trim();
            const current = Number(currentRaw);
            const row = input.closest("tr");

            if (!Number.isNaN(current) && current !== original && currentRaw !== "") {
              updates.push({
                variantId: Number(input.dataset.variantId),
                price: currentRaw,
              });
              row.classList.add("is-changed");
            } else {
              row.classList.remove("is-changed");
            }
          });

          return updates;
        }

        function refreshSaveAllButton() {
          const updates = getChangedUpdates();
          const btn = document.getElementById("save-all-btn");
          btn.disabled = updates.length === 0;
          btn.textContent = "Spara alla ändringar (" + updates.length + ")";
        }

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
                <td>
                  <input type="number" 
                  step="0.01" 
                  class="price-input"
                  id="input-\${variant.id}" 
                  data-variant-id="\${variant.id}"
                  data-original-price="\${variant.price}"
                  value="\${variant.price}" 
                  oninput="refreshSaveAllButton()"
                  />
                </td>
                <td><button onclick="updatePrice(\${variant.id})">Spara pris</button></td>
              \`;
              tbody.appendChild(tr);
            });
            
            refreshSaveAllButton();
          } catch (err) {
            statusEl.textContent = "Fel: " + err.message;
          }
        }
          

        async function updatePrice(variantId) {
          const statusEl = document.getElementById("status");
          const input = document.getElementById("input-" + variantId);
          const cleanPrice = String(input.value).replace(",", ".").trim();

          const res = await fetch("/api/variants/" + variantId + "/price", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ price: cleanPrice }),
          });
          const data = await res.json();

          if (res.ok) {
            document.getElementById("price-" + variantId).textContent = data.variant.price + " kr";
            input.dataset.originalPrice = data.variant.price;
            input.value = data.variant.price;
            refreshSaveAllButton();
            statusEl.textContent = "Uppdaterade priset till " + data.variant.price + " kr!";
          } else {
            statusEl.textContent = "Fel: " + (data.error || "Kunde inte uppdatera");
          }
        }
        async function saveAllChanges() {
          const statusEl = document.getElementById("status");
          const btn = document.getElementById("save-all-btn");
          const updates = getChangedUpdates();
          if (updates.length === 0) return;

          btn.disabled = true;
          statusEl.textContent = "Sparar " + updates.length + " ändringar...";

          try {
            const res = await fetch("/api/variants/prices/bulk", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ updates }),
            });
            const data = await res.json();

            if (!res.ok) {
              statusEl.textContent = "Fel: " + (data.error || "Kunde inte uppdatera");
              return;
            }

            (data.updated || []).forEach((variant) => {
              const priceCell = document.getElementById("price-" + variant.id);
              const input = document.getElementById("input-" + variant.id);
              if (priceCell) priceCell.textContent = variant.price + " kr";
              if (input) {
                input.dataset.originalPrice = variant.price;
                input.value = variant.price;
              }
            });

            refreshSaveAllButton();
            statusEl.textContent = data.message + (data.errors?.length ? \` (\${data.errors.length} misslyckades)\` : "");
          } catch (err) {
            statusEl.textContent = "Fel: " + err.message;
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