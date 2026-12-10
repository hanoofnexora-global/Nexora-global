// Netlify Function: POST /.netlify/functions/chat
// Receives { message: "..." } and returns { reply: "..." } using Google Gemini.
// Your key stays secret on the server: set GEMINI_API_KEY in Netlify > Environment variables.

const HEADERS = { 'Content-Type': 'application/json' };
const reply = (statusCode, body) => ({ statusCode, headers: HEADERS, body: JSON.stringify(body) });

exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') return reply(405, { error: 'Method not allowed' });

  const key = process.env.GEMINI_API_KEY;
  if (!key) return reply(500, { error: 'GEMINI_API_KEY is not set' });

  let message = '';
  try {
    message = String(JSON.parse(event.body || '{}').message || '').trim();
  } catch (e) {
    return reply(400, { error: 'Bad request' });
  }
  if (!message) return reply(400, { error: 'Missing message' });
  if (message.length > 20000) message = message.slice(-20000);

  // Change the model without editing code: set GEMINI_MODEL in Netlify if Google renames it.
  const model = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
  const url = 'https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(model) + ':generateContent';

  try {
    const r = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: message }] }] })
    });
    if (r.status === 429) return reply(429, { error: 'Too many requests' });
    if (!r.ok) return reply(502, { error: 'The AI service returned an error', status: r.status });
    const j = await r.json();
    const parts = (((j.candidates || [])[0] || {}).content || {}).parts || [];
    return reply(200, { reply: parts.map(p => p.text || '').join('') });
  } catch (e) {
    return reply(502, { error: 'Could not reach the AI service' });
  }
};
