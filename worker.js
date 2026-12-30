export default {
  async fetch(request, env) {
    const url = new URL(request.url);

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
          const card = await request.json();
          const cardOwner = (card.owner_id || ownerId || "default").trim().toLowerCase();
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
          const key = url.searchParams.get("key");
          const clearAll = url.searchParams.get("all");

          if (clearAll === "1") {
            await env.DB.prepare("DELETE FROM collection WHERE owner_id = ?").bind(ownerId).run();
          } else if (key) {
            await env.DB.prepare("DELETE FROM collection WHERE owner_id = ? AND key = ?").bind(ownerId, key).run();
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
