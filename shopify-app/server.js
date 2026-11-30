import dotenv from "dotenv";

dotenv.config();

const { SHOPIFY_STORE, SHOPIFY_API_VERSION, SHOPIFY_ACCESS_TOKEN } = process.env;

if (!SHOPIFY_STORE || !SHOPIFY_API_VERSION || !SHOPIFY_ACCESS_TOKEN) {
  console.error("Saknar miljövariabler i .env (SHOPIFY_STORE, SHOPIFY_API_VERSION, SHOPIFY_ACCESS_TOKEN)");
  process.exit(1);
}
 const baseUrl = "https://" + process.env.SHOPIFY_STORE + "/admin/api/" + process.env.SHOPIFY_API_VERSION;

 function getNextPageUrl(linkHeader) {
  if (!linkHeader) return null;
  const match = linkHeader.match(/<([^>]+)>;\s*rel="next"/);
  return match ? match[1] : null;
 }

async function run() {
  try {
    let response = await fetch(baseUrl + `${baseUrl}/products.json?limit=5`, {
        headers: {
            "X-Shopify-Access-Token": SHOPIFY_ACCESS_TOKEN,
            "Content-Type": "application/json"
        },
    });

    console.log("Status:", response.status);

    if (!response.ok) {
        const errorText = await response.text();
        console.error("API-fel:", errorText);
        return;
    }

    const data = await response.json();
    const linkHeader = response.headers.get("link");
    const nextUrl = link.match(/<[^>]+>;\s*rel="next"/) [1]
 
    console.log("Antal hämtade produkter:", data.products?.length ?? 0);
    console.log("Nästa sida (nextUrl):", nextUrl ?? "Ingen");
  } catch (error) {
    console.error("Nätverks- eller körningsfel:", error);
  }
}

run();