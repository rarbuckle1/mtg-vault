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

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const sessionSecret = env.SESSION_SECRET || "mtg-vault-dev-secret-change-me";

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

        // Strip data URL prefix if present (e.g., "data:image/jpeg;base64,")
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

        // Try multiple Gemini models in order if one hits a temporary 503/429 spike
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

          // Only stop early on auth/key errors; keep trying fallback models on 404, 429, 503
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
            "SELECT owner_id, key, scryfall_id, name, set_code, set_name, collector_number, finish, quantity, price_usd, sale_price, image_url FROM collection WHERE owner_id = ? AND for_sale = 1 AND quantity > 0 ORDER BY name ASC"
          )
          .bind(seller)
          .all();
        return Response.json(results || []);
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
              for_sale, sale_price
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(key) DO UPDATE SET
              owner_id = excluded.owner_id,
              quantity = excluded.quantity,
              price_usd = excluded.price_usd,
              for_sale = excluded.for_sale,
              sale_price = excluded.sale_price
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
              : null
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

    // For everything else (like /index.html and /store.html), serve static assets
    return env.ASSETS.fetch(request);
  }
};
