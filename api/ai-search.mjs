import bands from '../src/data/bands.json' with { type: 'json' };
import cities from '../src/data/cities.json' with { type: 'json' };

const cityNames = new Map(cities.map((c) => [c.id, c.name]));
const catalog = bands.map((b) => ({
  id: b.id,
  name: b.name,
  genre: b.genre,
  tags: b.subgenres,
  city: cityNames.get(b.cityId),
}));
const known = new Set(catalog.map((b) => b.id));

export async function search(query) {
  const model = process.env.GEMINI_MODEL,
    key = process.env.GEMINI_API_KEY;
  if (!key || !model || !/^[\w.-]+$/.test(model)) return { mode: 'local' };
  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
      {
        method: 'POST',
        signal: AbortSignal.timeout(4500),
        headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify({
          systemInstruction: {
            parts: [
              {
                text: 'Подбери записи из каталога, соответствующие запросу. Возвращай только массив подходящих id. Для пустого результата верни [].',
              },
            ],
          },
          contents: [{ parts: [{ text: JSON.stringify({ catalog, query }) }] }],
          generationConfig: {
            responseMimeType: 'application/json',
            responseSchema: { type: 'ARRAY', items: { type: 'STRING' } },
            maxOutputTokens: 700,
          },
        }),
      }
    );
    if (!response.ok) return { mode: 'local' };
    const payload = await response.json();
    const ids = JSON.parse(
      payload.candidates?.[0]?.content?.parts?.findLast((p) => typeof p.text === 'string')?.text
    );
    if (!Array.isArray(ids)) return { mode: 'local' };
    const matches = [...new Set(ids.filter((id) => known.has(id)))];
    if (ids.length && !matches.length) return { mode: 'local' };
    return {
      mode: 'ai',
      ids: matches,
      explanation: `По вашему запросу найдено групп: ${matches.length}.`,
    };
  } catch {
    return { mode: 'local' };
  }
}
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    res.statusCode = 405;
    return res.end();
  }
  let body = req.body;
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch {
      body = null;
    }
  }
  if (typeof body?.query !== 'string' || !body.query.trim() || body.query.length > 200) {
    res.statusCode = 400;
    return res.end();
  }
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(await search(body.query.trim())));
}
