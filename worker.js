// Simple Web Crypto helpers for password hashing and HMAC session tokens
async function sha256Hex(str) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(str));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, "0")).join("");
}

async function signToken(payloadObj, secret) {
  const data = btoa(JSON.stringify(payloadObj));
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(data));
  const sigB64 = btoa(String.fromCharCode(...new Uint8Array(sig)));
  return `${data}.${sigB64}`;
}

async function verifyToken(token, secret) {
  if (!token || !token.includes(".")) return null;
  try {
    const [data, sigB64] = token.split(".");
    const key = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(secret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["verify"]
    );
    const sigBytes = Uint8Array.from(atob(sigB64), c => c.charCodeAt(0));
    const ok = await crypto.subtle.verify("HMAC", key, sigBytes, new TextEncoder().encode(data));
    if (!ok) return null;
    return JSON.parse(atob(data));
  } catch {
    return null;
  }
}

async function verifyStripeSignature(rawBody, sigHeader, secret) {
  if (!sigHeader || !secret) return false;
  const parts = Object.fromEntries(sigHeader.split(",").map(p => p.split("=")));
  if (!parts.t || !parts.v1) return false;
  const payload = `${parts.t}.${rawBody}`;
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload));
  const computed = [...new Uint8Array(sig)].map(b => b.toString(16).padStart(2, "0")).join("");
  return computed === parts.v1;
}

const FREE_SHIPPING_THRESHOLD_CENTS = 3500; // $35.00
const FLAT_SHIPPING_CENTS = 399;            // $3.99

// Keyless TCGCSV (daily TCGPlayer mirror) helper for Magic: The Gathering (categoryId = 1)
const TCGCSV_MTG_CATEGORY_ID = 1;
const TCGCSV_HEADERS = {
  "User-Agent": "MTG-Vault/1.0 (https://mtg.servercapital.dev)",
  "Accept": "application/json"
};

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const sessionSecret = env.SESSION_SECRET || "mtg-vault-dev-secret-change-me";

    // Handle /api/sealed/groups -> list MTG sets from TCGCSV (no API key required)
    if (url.pathname === "/api/sealed/groups" && request.method === "GET") {
      try {
        const res = await fetch(`https://tcgcsv.com/tcgplayer/${TCGCSV_MTG_CATEGORY_ID}/groups`, {
          headers: TCGCSV_HEADERS
        });
        if (!res.ok) throw new Error(`TCGCSV groups error: ${res.status}`);
        const json = await res.json();
        const groups = (json.results || [])
          .map(g => ({
            groupId: g.groupId,
            name: g.name,
            abbreviation: g.abbreviation || "",
            publishedOn: g.publishedOn || ""
          }))
          .sort((a, b) => (b.publishedOn || "").localeCompare(a.publishedOn || ""));
        return Response.json(groups);
      } catch (err) {
        return Response.json({ error: err.message }, { status: 502 });
      }
    }

    // Handle /api/sealed/search -> fetch sealed products + live market prices from TCGCSV
    if (url.pathname === "/api/sealed/search" && request.method === "GET") {
      try {
        const groupId = (url.searchParams.get("groupId") || "").trim();
        const q = (url.searchParams.get("q") || "").trim().toLowerCase();
        if (!groupId) {
          return Response.json({ error: "Missing groupId" }, { status: 400 });
        }

        const [prodRes, priceRes] = await Promise.all([
          fetch(`https://tcgcsv.com/tcgplayer/${TCGCSV_MTG_CATEGORY_ID}/${encodeURIComponent(groupId)}/products`, {
            headers: TCGCSV_HEADERS
          }),
          fetch(`https://tcgcsv.com/tcgplayer/${TCGCSV_MTG_CATEGORY_ID}/${encodeURIComponent(groupId)}/prices`, {
            headers: TCGCSV_HEADERS
          })
        ]);

        if (!prodRes.ok || !priceRes.ok) {
          throw new Error("Failed to fetch sealed catalog or pricing from TCGCSV.");
        }

        const prodJson = await prodRes.json();
        const priceJson = await priceRes.json();

        const priceMap = {};
        for (const p of priceJson.results || []) {
          const val = p.marketPrice ?? p.midPrice ?? p.lowPrice ?? 0;
          if (!priceMap[p.productId] || p.subTypeName === "Normal") {
            priceMap[p.productId] = Number(val) || 0;
          }
        }

        // Keep sealed products (items without a card collector number)
        const sealedKeywords = /box|bundle|deck|pack|booster|case|kit|prerelease|fat pack|collector|commander|tin|set|display|sleeve|deck box|playmat|binder/i;
        const results = (prodJson.results || [])
          .filter(item => {
            const hasNumber = (item.extendedData || []).some(d => d.name === "Number" && d.value);
            if (hasNumber) return false;
            if (!sealedKeywords.test(item.name || "")) return false;
            if (q && !(item.name || "").toLowerCase().includes(q)) return false;
            return true;
          })
          .map(item => ({
            product_id: String(item.productId),
            name: item.name,
            image_url: item.imageUrl || "",
            market_price: Number((priceMap[item.productId] || 0).toFixed(2))
          }))
          .sort((a, b) => b.market_price - a.market_price);

        return Response.json(results);
      } catch (err) {
        return Response.json({ error: err.message }, { status: 502 });
      }
    }

    // Handle /api/auth/register -> create a new seller account
    if (url.pathname === "/api/auth/register" && request.method === "POST") {
      try {
        const { seller_id, display_name, password } = await request.json();
        const id = String(seller_id || "").trim().toLowerCase().replace(/[^a-z0-9_-]/g, "");
        if (!id || !password || password.length < 4) {
          return Response.json({ error: "Use a valid seller ID and password (min 4 chars)." }, { status: 400 });
        }
        const hash = await sha256Hex(`${id}:${password}`);
        await env.DB.prepare(
          "INSERT INTO sellers (seller_id, display_name, password_hash, created_at) VALUES (?, ?, ?, ?)"
        ).bind(id, display_name || id, hash, new Date().toISOString()).run();

        const token = await signToken({ seller_id: id, display_name: display_name || id }, sessionSecret);
        return Response.json({ ok: true, seller_id: id, display_name: display_name || id, token });
      } catch (err) {
        return Response.json({ error: "Seller ID already exists or DB error: " + err.message }, { status: 400 });
      }
    }

    // Handle /api/auth/login -> verify seller credentials and return signed token
    if (url.pathname === "/api/auth/login" && request.method === "POST") {
      try {
        const { seller_id, password } = await request.json();
        const id = String(seller_id || "").trim().toLowerCase();
        const row = await env.DB.prepare("SELECT * FROM sellers WHERE seller_id = ?").bind(id).first();
        if (!row) return Response.json({ error: "Seller not found." }, { status: 401 });

        const hash = await sha256Hex(`${id}:${password}`);
        if (hash !== row.password_hash) {
          return Response.json({ error: "Incorrect password." }, { status: 401 });
        }

        const token = await signToken({ seller_id: row.seller_id, display_name: row.display_name }, sessionSecret);
        return Response.json({ ok: true, seller_id: row.seller_id, display_name: row.display_name, token });
      } catch (err) {
        return Response.json({ error: err.message }, { status: 500 });
      }
    }

    // Handle /api/identify -> Vision AI card recognition via Gemini (with auto-fallback on 503/429)
    if (url.pathname === "/api/identify" && request.method === "POST") {
      try {
        if (!env.GEMINI_API_KEY) {
          return Response.json(
            { error: "GEMINI_API_KEY secret is not configured in Cloudflare." },
            { status: 500 }
          );
        }

        const { image } = await request.json();
        if (!image) {
          return Response.json({ error: "Missing image data" }, { status: 400 });
        }

        const base64Data = image.includes(",") ? image.split(",")[1] : image;

        const payload = {
          contents: [
            {
              parts: [
                {
                  text:
                    "Identify this Magic: The Gathering card from the photo. " +
                    "Return strictly a JSON object with keys: " +
                    "\"name\" (exact English card name), " +
                    "\"set\" (3-5 letter set code if visible, else empty string), " +
                    "\"collector_number\" (collector number if visible, else empty string). " +
                    "Do not include markdown formatting or extra text."
                },
                {
                  inlineData: {
                    mimeType: "image/jpeg",
                    data: base64Data
                  }
                }
              ]
            }
          ],
          generationConfig: {
            responseMimeType: "application/json"
          }
        };

        const models = [
          "gemini-3.5-flash-lite",
          "gemini-3.5-flash",
          "gemini-3.0-flash"
        ];

        let lastStatus = 502;
        let lastDetail = "No model responded.";

        for (const model of models) {
          const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
          const aiRes = await fetch(apiUrl, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "x-goog-api-key": env.GEMINI_API_KEY
            },
            body: JSON.stringify(payload)
          });

          if (aiRes.ok) {
            const aiJson = await aiRes.json();
            const rawText = aiJson?.candidates?.[0]?.content?.parts?.[0]?.text || "{}";
            const parsed = JSON.parse(rawText);

            return Response.json({
              name: parsed.name || "",
              set: parsed.set || "",
              collector_number: parsed.collector_number || "",
              model_used: model
            });
          }

          lastStatus = aiRes.status;
          const errText = await aiRes.text();
          try {
            const parsedErr = JSON.parse(errText);
            lastDetail = parsedErr?.error?.message || errText;
          } catch {
            lastDetail = errText;
          }

          if (aiRes.status === 401 || aiRes.status === 403) {
            break;
          }
        }

        return Response.json(
          { error: `Gemini ${lastStatus}: ${lastDetail}` },
          { status: lastStatus }
        );
      } catch (err) {
        return Response.json({ error: err.message }, { status: 500 });
      }
    }

    // Handle /api/store -> public storefront (only cards marked for_sale = 1 and in stock)
    if (url.pathname === "/api/store" && request.method === "GET") {
      try {
        const seller = (url.searchParams.get("seller") || "default").trim().toLowerCase();
        const { results } = await env.DB
          .prepare(
            "SELECT owner_id, key, scryfall_id, name, set_code, set_name, collector_number, finish, quantity, price_usd, sale_price, image_url, condition, category, colors FROM collection WHERE owner_id = ? AND for_sale = 1 AND quantity > 0 ORDER BY name ASC"
          )
          .bind(seller)
          .all();
        return Response.json(results || []);
      } catch (err) {
        return Response.json({ error: err.message }, { status: 500 });
      }
    }

    // Handle /api/checkout -> create a Stripe Checkout Session using live D1 prices & stock
    if (url.pathname === "/api/checkout" && request.method === "POST") {
      try {
        if (!env.STRIPE_SECRET_KEY) {
          return Response.json({ error: "STRIPE_SECRET_KEY is not configured in Cloudflare." }, { status: 500 });
        }
        const { seller, items } = await request.json();
        const sellerId = String(seller || "default").trim().toLowerCase();
        if (!Array.isArray(items) || items.length === 0) {
          return Response.json({ error: "Cart is empty." }, { status: 400 });
        }

        const params = new URLSearchParams();
        params.append("mode", "payment");
        params.append("success_url", `${url.origin}/store.html?seller=${encodeURIComponent(sellerId)}&status=success`);
        params.append("cancel_url", `${url.origin}/store.html?seller=${encodeURIComponent(sellerId)}&status=cancel`);
        params.append("shipping_address_collection[allowed_countries][0]", "US");
        // Set Stripe Checkout expiration to 30 minutes (minimum allowed)
        params.append("expires_at", String(Math.floor(Date.now() / 1000) + 1800));

        const reservedItems = [];
        let subtotalCents = 0;

        const restoreReserved = async () => {
          for (const item of reservedItems) {
            await env.DB.prepare(
              "UPDATE collection SET quantity = quantity + ? WHERE owner_id = ? AND key = ?"
            ).bind(item.qty, sellerId, item.key).run();
          }
        };

        for (let i = 0; i < items.length; i++) {
          const reqItem = items[i];
          const qty = Math.max(1, parseInt(reqItem.qty, 10) || 1);

          // Atomically reserve stock ONLY if quantity >= requested qty
          const row = await env.DB.prepare(`
            UPDATE collection
            SET quantity = quantity - ?
            WHERE owner_id = ? AND key = ? AND for_sale = 1 AND quantity >= ?
            RETURNING key, name, set_code, finish, condition, price_usd, sale_price
          `).bind(qty, sellerId, reqItem.key, qty).first();

          if (!row) {
            await restoreReserved();
            return Response.json(
              { error: `Sorry, insufficient stock (or card is currently reserved by another buyer).` },
              { status: 409 }
            );
          }

          reservedItems.push({ key: row.key, qty });

          const unitPrice = row.sale_price !== null && row.sale_price !== undefined ? Number(row.sale_price) : Number(row.price_usd);
          const unitAmountCents = Math.max(50, Math.round((Number.isFinite(unitPrice) ? unitPrice : 0.5) * 100));
          subtotalCents += unitAmountCents * qty;

          const condLabel = row.condition || "NM";
          params.append(`line_items[${i}][price_data][currency]`, "usd");
          params.append(`line_items[${i}][price_data][product_data][name]`, `${row.name} (${row.set_code} • ${row.finish} • ${condLabel})`);
          params.append(`line_items[${i}][price_data][unit_amount]`, String(unitAmountCents));
          params.append(`line_items[${i}][quantity]`, String(qty));
        }

        // Dynamic Free Shipping over $35.00; flat $3.99 tracked shipping below $35.00
        if (subtotalCents < FREE_SHIPPING_THRESHOLD_CENTS) {
          const shipIdx = items.length;
          params.append(`line_items[${shipIdx}][price_data][currency]`, "usd");
          params.append(`line_items[${shipIdx}][price_data][product_data][name]`, "Tracked Shipping (Free on orders $35+)");
          params.append(`line_items[${shipIdx}][price_data][unit_amount]`, String(FLAT_SHIPPING_CENTS));
          params.append(`line_items[${shipIdx}][quantity]`, "1");
        }

        params.append("metadata[seller_id]", sellerId);
        params.append("metadata[items]", JSON.stringify(reservedItems));

        const stripeRes = await fetch("https://api.stripe.com/v1/checkout/sessions", {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${env.STRIPE_SECRET_KEY}`,
            "Content-Type": "application/x-www-form-urlencoded"
          },
          body: params.toString()
        });
        const stripeData = await stripeRes.json();
        if (!stripeRes.ok) {
          await restoreReserved();
          return Response.json({ error: stripeData?.error?.message || "Stripe error" }, { status: stripeRes.status });
        }

        return Response.json({ url: stripeData.url });
      } catch (err) {
        return Response.json({ error: err.message }, { status: 500 });
      }
    }

    // Handle /api/stripe-webhook -> finalize sold cards or restore expired reservations
    if (url.pathname === "/api/stripe-webhook" && request.method === "POST") {
      try {
        const rawBody = await request.text();
        const sigHeader = request.headers.get("stripe-signature");
        const valid = await verifyStripeSignature(rawBody, sigHeader, env.STRIPE_WEBHOOK_SECRET);
        if (!valid) {
          return Response.json({ error: "Invalid Stripe signature" }, { status: 400 });
        }

        const event = JSON.parse(rawBody);
        const session = event.data?.object || {};
        const sellerId = session.metadata?.seller_id || "default";
        const items = JSON.parse(session.metadata?.items || "[]");

        if (event.type === "checkout.session.completed") {
          for (const item of items) {
            await env.DB.prepare(
              "DELETE FROM collection WHERE owner_id = ? AND key = ? AND quantity <= 0"
            ).bind(sellerId, item.key).run();
          }

          // v1.9.0: Persist completed order in D1
          await env.DB.prepare(`
            CREATE TABLE IF NOT EXISTS orders (
              id TEXT PRIMARY KEY,
              seller_id TEXT NOT NULL,
              buyer_name TEXT,
              buyer_email TEXT,
              shipping_address TEXT,
              items_json TEXT,
              amount_total_cents INTEGER,
              status TEXT DEFAULT 'paid',
              created_at TEXT
            )
          `).run();

          const ship = session.shipping_details || session.customer_details || {};
          const addr = ship.address || {};
          const formattedAddr = [addr.line1, addr.line2, addr.city, addr.state, addr.postal_code, addr.country]
            .filter(Boolean)
            .join(", ");

          await env.DB.prepare(`
            INSERT OR REPLACE INTO orders (
              id, seller_id, buyer_name, buyer_email, shipping_address, items_json, amount_total_cents, status, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
          `).bind(
            session.id,
            sellerId,
            ship.name || session.customer_details?.name || "Buyer",
            session.customer_details?.email || "",
            formattedAddr,
            JSON.stringify(items),
            Number(session.amount_total) || 0,
            "paid",
            new Date().toISOString()
          ).run();
        } else if (event.type === "checkout.session.expired") {
          for (const item of items) {
            await env.DB.prepare(
              "UPDATE collection SET quantity = quantity + ? WHERE owner_id = ? AND key = ?"
            ).bind(item.qty, sellerId, item.key).run();
          }
        }

        return Response.json({ received: true });
      } catch (err) {
        return Response.json({ error: err.message }, { status: 500 });
      }
    }

    // v1.9.0: Handle GET /api/orders -> protected seller order history
    if (url.pathname === "/api/orders" && request.method === "GET") {
      try {
        const authHeader = request.headers.get("Authorization") || "";
        const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";
        const session = await verifyToken(token, sessionSecret);
        if (!session) {
          return Response.json({ error: "Unauthorized." }, { status: 401 });
        }

        await env.DB.prepare(`
          CREATE TABLE IF NOT EXISTS orders (
            id TEXT PRIMARY KEY,
            seller_id TEXT NOT NULL,
            buyer_name TEXT,
            buyer_email TEXT,
            shipping_address TEXT,
            items_json TEXT,
            amount_total_cents INTEGER,
            status TEXT DEFAULT 'paid',
            tracking_number TEXT,
            created_at TEXT
          )
        `).run();

        const { results } = await env.DB
          .prepare("SELECT * FROM orders WHERE seller_id = ? ORDER BY created_at DESC")
          .bind(session.seller_id)
          .all();

        return Response.json(results || []);
      } catch (err) {
        return Response.json({ error: err.message }, { status: 500 });
      }
    }

    // v2.3.0: Handle PATCH /api/orders -> mark order shipped & save tracking number
    if (url.pathname === "/api/orders" && request.method === "PATCH") {
      try {
        const authHeader = request.headers.get("Authorization") || "";
        const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";
        const session = await verifyToken(token, sessionSecret);
        if (!session) {
          return Response.json({ error: "Unauthorized." }, { status: 401 });
        }

        const { id, status, tracking_number } = await request.json();
        if (!id) {
          return Response.json({ error: "Missing order id." }, { status: 400 });
        }

        // Safely add tracking_number column on older D1 tables
        try {
          await env.DB.prepare("ALTER TABLE orders ADD COLUMN tracking_number TEXT").run();
        } catch {
          // Column already exists
        }

        const newStatus = status === "shipped" ? "shipped" : "paid";
        const tracking = String(tracking_number || "").trim();

        await env.DB.prepare(
          "UPDATE orders SET status = ?, tracking_number = ? WHERE id = ? AND seller_id = ?"
        ).bind(newStatus, tracking, id, session.seller_id).run();

        return Response.json({ ok: true, id, status: newStatus, tracking_number: tracking });
      } catch (err) {
        return Response.json({ error: err.message }, { status: 500 });
      }
    }

    // Handle /api/cards routes
    if (url.pathname === "/api/cards") {
      try {
        const ownerId = (url.searchParams.get("seller") || "default").trim().toLowerCase();

        // GET /api/cards -> load saved collection for this owner
        if (request.method === "GET") {
          const { results } = await env.DB
            .prepare("SELECT * FROM collection WHERE owner_id = ? ORDER BY added_at DESC")
            .bind(ownerId)
            .all();
          return Response.json(results || []);
        }

        // POST /api/cards -> add a card or update its quantity / store listing
        if (request.method === "POST") {
          const authHeader = request.headers.get("Authorization") || "";
          const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";
          const session = await verifyToken(token, sessionSecret);
          if (!session) {
            return Response.json({ error: "Unauthorized. Please sign in to edit this vault." }, { status: 401 });
          }

          const card = await request.json();
          const cardOwner = session.seller_id;
          await env.DB.prepare(`
            INSERT INTO collection (
              owner_id, key, scryfall_id, name, set_code, set_name,
              collector_number, finish, quantity, price_usd, image_url, added_at,
              for_sale, sale_price, condition, category, colors
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(key) DO UPDATE SET
              owner_id = excluded.owner_id,
              quantity = excluded.quantity,
              price_usd = excluded.price_usd,
              for_sale = excluded.for_sale,
              sale_price = excluded.sale_price,
              condition = excluded.condition,
              category = excluded.category,
              colors = excluded.colors
          `).bind(
            cardOwner,
            card.key,
            card.scryfall_id,
            card.name,
            card.set_code,
            card.set_name,
            card.collector_number,
            card.finish,
            card.quantity,
            card.price_usd,
            card.image_url,
            card.added_at || new Date().toISOString(),
            card.for_sale ? 1 : 0,
            card.sale_price !== undefined && card.sale_price !== null && card.sale_price !== ""
              ? Number(card.sale_price)
              : null,
            card.condition || "NM",
            card.category || "singles",
            card.colors || ""
          ).run();

          return Response.json({ ok: true });
        }

        // DELETE /api/cards?key=... -> remove one card (or clear all with ?all=1)
        if (request.method === "DELETE") {
          const authHeader = request.headers.get("Authorization") || "";
          const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";
          const session = await verifyToken(token, sessionSecret);
          if (!session) {
            return Response.json({ error: "Unauthorized. Please sign in to delete cards." }, { status: 401 });
          }

          const key = url.searchParams.get("key");
          const clearAll = url.searchParams.get("all");

          if (clearAll === "1") {
            await env.DB.prepare("DELETE FROM collection WHERE owner_id = ?").bind(session.seller_id).run();
          } else if (key) {
            await env.DB.prepare("DELETE FROM collection WHERE owner_id = ? AND key = ?").bind(session.seller_id, key).run();
          } else {
            return Response.json({ error: "Missing key" }, { status: 400 });
          }

          return Response.json({ ok: true });
        }

        return new Response("Method not allowed", { status: 405 });
      } catch (err) {
        return Response.json({ error: err.message }, { status: 500 });
      }
    }

    // Explicitly serve store.html for /store or /store.html so it never falls back to index.html
    if (url.pathname === "/store" || url.pathname === "/store.html") {
      const storeReq = new Request(new URL("/store", url.origin), {
        method: "GET",
        headers: request.headers
      });
      const res = await env.ASSETS.fetch(storeReq);
      if (res.status >= 300 && res.status < 400) {
        return env.ASSETS.fetch(new Request(new URL("/store.html", url.origin), { method: "GET" }));
      }
      return res;
    }

    // For everything else (like /index.html), serve static assets
    return env.ASSETS.fetch(request);
  },

  // v2.1.0: Daily Price Refresh Cron (Cloudflare Scheduled Trigger)
  async scheduled(event, env, ctx) {
    ctx.waitUntil((async () => {
      try {
        const { results } = await env.DB
          .prepare("SELECT key, scryfall_id, finish FROM collection WHERE category = 'singles' AND scryfall_id IS NOT NULL")
          .all();

        const rows = results || [];
        if (rows.length === 0) return;

        // Batch in chunks of 75 (Scryfall /cards/collection max)
        for (let i = 0; i < rows.length; i += 75) {
          const chunk = rows.slice(i, i + 75);
          const uniqueIds = [...new Set(chunk.map(r => r.scryfall_id))];

          const res = await fetch("https://api.scryfall.com/cards/collection", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "User-Agent": "MTG-Vault/2.1"
            },
            body: JSON.stringify({
              identifiers: uniqueIds.map(id => ({ id }))
            })
          });

          if (!res.ok) continue;
          const data = await res.json();
          const priceMap = {};
          for (const card of data.data || []) {
            priceMap[card.id] = card.prices || {};
          }

          for (const row of chunk) {
            const p = priceMap[row.scryfall_id];
            if (!p) continue;
            const rawPrice = row.finish === "foil"
              ? (p.usd_foil || p.usd)
              : row.finish === "etched"
                ? (p.usd_etched || p.usd_foil || p.usd)
                : p.usd;
            const newPrice = Number(rawPrice);
            if (Number.isFinite(newPrice) && newPrice > 0) {
              await env.DB.prepare(
                "UPDATE collection SET price_usd = ? WHERE key = ?"
              ).bind(newPrice, row.key).run();
            }
          }
        }
      } catch (err) {
        console.error("Daily price refresh failed:", err);
      }
    })());
  }
};
