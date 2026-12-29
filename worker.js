export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // Handle /api/identify -> Vision AI card recognition via Gemini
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

        const apiUrl = "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent";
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

        const aiRes = await fetch(apiUrl, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": env.GEMINI_API_KEY
          },
          body: JSON.stringify(payload)
        });

        if (!aiRes.ok) {
          const errText = await aiRes.text();
          let shortDetail = errText;
          try {
            const parsedErr = JSON.parse(errText);
            shortDetail = parsedErr?.error?.message || errText;
          } catch {}
          return Response.json(
            { error: `Gemini ${aiRes.status}: ${shortDetail}` },
            { status: 502 }
          );
        }

        const aiJson = await aiRes.json();
        const rawText = aiJson?.candidates?.[0]?.content?.parts?.[0]?.text || "{}";
        const parsed = JSON.parse(rawText);

        return Response.json({
          name: parsed.name || "",
          set: parsed.set || "",
          collector_number: parsed.collector_number || ""
        });
      } catch (err) {
        return Response.json({ error: err.message }, { status: 500 });
      }
    }

    // Handle /api/cards routes
    if (url.pathname === "/api/cards") {
      try {
        // GET /api/cards -> load your saved collection
        if (request.method === "GET") {
          const { results } = await env.DB
            .prepare("SELECT * FROM collection ORDER BY added_at DESC")
            .all();
          return Response.json(results || []);
        }

        // POST /api/cards -> add a card or update its quantity
        if (request.method === "POST") {
          const card = await request.json();
          await env.DB.prepare(`
            INSERT INTO collection (
              key, scryfall_id, name, set_code, set_name,
              collector_number, finish, quantity, price_usd, image_url, added_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(key) DO UPDATE SET
              quantity = excluded.quantity,
              price_usd = excluded.price_usd
          `).bind(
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
            card.added_at || new Date().toISOString()
          ).run();

          return Response.json({ ok: true });
        }

        // DELETE /api/cards?key=... -> remove one card (or clear all with ?all=1)
        if (request.method === "DELETE") {
          const key = url.searchParams.get("key");
          const clearAll = url.searchParams.get("all");

          if (clearAll === "1") {
            await env.DB.prepare("DELETE FROM collection").run();
          } else if (key) {
            await env.DB.prepare("DELETE FROM collection WHERE key = ?").bind(key).run();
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

    // For everything else (like /index.html), serve static assets
    return env.ASSETS.fetch(request);
  }
};
