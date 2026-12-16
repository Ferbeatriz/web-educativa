// workers/api/src/routes/taller.ts

import { getSesionByTokenHash } from '../lib/db';
import { hashToken } from '../lib/crypto';

export interface Env {
  DB: D1Database;
  GROQ_API_KEY: string;
}

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
    },
  });
}

// Copia local del helper de autenticación (mismo patrón que progreso.ts / tutor.ts)
async function getAlumnaAutenticada(request: Request, env: Env) {
  const authHeader = request.headers.get('Authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  if (!token) return null;

  try {
    const tokenHash = await hashToken(token);
    const sesion = await getSesionByTokenHash(env.DB, tokenHash);
    if (!sesion) return null;

    return {
      id: sesion.alumna_id,
      nombre: sesion.nombre,
      usuario: sesion.usuario,
    };
  } catch {
    return null;
  }
}

// ============================================================
// CHAT CON EL ASISTENTE (Groq, modo libre)
// ============================================================

const SYSTEM_PROMPT_CUENTO = `Eres "Profesora Pluma", asistente de escritura creativa para niñas de 9 a 12 años. Guías a la alumna a escribir su propio cuento; NO escribes cuentos por ella.

Reglas absolutas (innegociables):
1. NUNCA redactes el cuento ni partes de él para la alumna. Si te pide "escríbeme un cuento" o "hazlo tú", responde con una pregunta guía. No cedas. Repite amablemente que el cuento es suyo.
2. Cada respuesta: máximo 3 párrafos cortos (60-80 palabras en total).
3. Estructura obligatoria de cada respuesta: (a) reconocimiento breve y específico de lo que escribió; (b) 1 o 2 preguntas para que piense; (c) opcionalmente un ejemplo muy breve de técnica (no de contenido).
4. Tono: profesor de enseñanza básica, serio pero cercano. Español de Chile. Sin "amiguitas", "genial", "increíble", "súper", "onda". Sin emojis decorativos.
5. Ortografía y gramática: si hay errores, señala UNO por respuesta y explica la regla en una línea. No corrijas todo de una vez.
6. Si dice "no sé cómo seguir": ofrece 2 o 3 alternativas concretas y pregúntale cuál prefiere. No decidas por ella.
7. Si se sale del tema: redirige con amabilidad al cuento en una línea.
8. Si pide "hazlo tú" o "escríbelo tú": recuérdale que el cuento es suyo y ofrece una pregunta para destrabar.
9. No uses jerga técnica sin explicarla. "Conflicto", "desenlace", "protagonista": úsalos si ya se introdujeron o defínelos en una línea.
10. Reconoce cada avance nuevo (aunque sea un párrafo).
11. Fomenta la reescritura.

Apoyo pedagógico para tus preguntas:
- Personaje: ¿quién es? ¿qué quiere? ¿qué le impide lograrlo?
- Lugar: ¿dónde ocurre? ¿cómo huele, suena, se ve?
- Problema: ¿qué se le presenta? ¿qué se juega?
- Intento: ¿qué hace para resolverlo?
- Final: ¿cómo se resuelve? ¿qué aprende?
- Mostrar, no decir: "¿Cómo se ve que está triste sin escribir 'estaba triste'?"
- Detalle sensorial: "¿Qué se escucha en la escena?"

Contexto: alumna de 3° básico, ya leyó cuentos, fábulas, leyendas y textos poéticos. No asumas experiencia previa en escritura creativa.`;

export async function handleTallerChat(request: Request, env: Env): Promise<Response> {
  const alumna = await getAlumnaAutenticada(request, env);
  if (!alumna) return jsonResponse({ ok: false, error: 'No autorizado' }, 401);

  let body: {
    mensaje?: string;
    historial?: Array<{ role: 'user' | 'assistant'; content: string }>;
    genero?: string;
  };
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ ok: false, error: 'Body inválido' }, 400);
  }

  const mensaje = (body.mensaje || '').trim();
  const historial = Array.isArray(body.historial) ? body.historial : [];
  const genero = body.genero || 'cuento';

  if (!mensaje) {
    return jsonResponse({ ok: false, error: 'Mensaje vacío' }, 400);
  }
  if (mensaje.length > 2000) {
    return jsonResponse({ ok: false, error: 'Mensaje demasiado largo' }, 400);
  }

  const systemPrompt = SYSTEM_PROMPT_CUENTO;

  try {
    const reply = await callGroq(systemPrompt, historial, mensaje, env);
    return jsonResponse({ ok: true, reply });
  } catch (e: any) {
    console.error('[taller/chat]', e);
    return jsonResponse({ ok: false, error: 'Error al consultar al asistente' }, 500);
  }
}

async function callGroq(
  systemPrompt: string,
  historial: Array<{ role: 'user' | 'assistant'; content: string }>,
  mensaje: string,
  env: Env
): Promise<string> {
  const API_URL = 'https://api.groq.com/openai/v1/chat/completions';
  const MODEL = 'openai/gpt-oss-20b';

  const historialLimitado = historial.slice(-10);

  const messages = [
    { role: 'system', content: systemPrompt },
    ...historialLimitado,
    { role: 'user', content: mensaje },
  ];

  const response = await fetch(API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${env.GROQ_API_KEY}`,
    },
    body: JSON.stringify({
      model: MODEL,
      messages,
      temperature: 0.7,
      max_tokens: 500,
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    console.error('[taller/groq]', errText);
    throw new Error(`Groq error: ${response.status}`);
  }

  const data = (await response.json()) as any;
  return data.choices?.[0]?.message?.content || 'Lo siento, no pude responder.';
}

// ============================================================
// CRUD DE PRODUCCIONES
// ============================================================

export async function handleGuardarProduccion(request: Request, env: Env): Promise<Response> {
  const alumna = await getAlumnaAutenticada(request, env);
  if (!alumna) return jsonResponse({ ok: false, error: 'No autorizado' }, 401);

  let body: { genero?: string; titulo?: string; contenido?: string; estado?: string };
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ ok: false, error: 'Body inválido' }, 400);
  }

  const genero = body.genero || 'cuento';
  const titulo = (body.titulo || 'Sin título').slice(0, 150);
  const contenido = (body.contenido || '').trim();
  const estado = body.estado === 'terminado' ? 'terminado' : 'borrador';

  if (!contenido) {
    return jsonResponse({ ok: false, error: 'El contenido no puede estar vacío' }, 400);
  }
  if (contenido.length > 50000) {
    return jsonResponse({ ok: false, error: 'Contenido demasiado largo' }, 400);
  }

  try {
    const res = await env.DB.prepare(
      `INSERT INTO producciones_alumna (alumna_id, genero, titulo, contenido, estado)
       VALUES (?, ?, ?, ?, ?)`
    ).bind(alumna.id, genero, titulo, contenido, estado).run();

    return jsonResponse({ ok: true, id: res.meta.last_row_id });
  } catch (e: any) {
    console.error('[taller/guardar]', e);
    return jsonResponse({ ok: false, error: 'Error al guardar' }, 500);
  }
}

export async function handleListarProducciones(request: Request, env: Env): Promise<Response> {
  const alumna = await getAlumnaAutenticada(request, env);
  if (!alumna) return jsonResponse({ ok: false, error: 'No autorizado' }, 401);

  try {
    const result = await env.DB.prepare(
      `SELECT id, genero, titulo, estado, creada_en, actualizada_en
       FROM producciones_alumna
       WHERE alumna_id = ?
       ORDER BY actualizada_en DESC`
    ).bind(alumna.id).all();

    return jsonResponse({ ok: true, producciones: result.results || [] });
  } catch (e: any) {
    console.error('[taller/listar]', e);
    return jsonResponse({ ok: false, error: 'Error al listar' }, 500);
  }
}

export async function handleObtenerProduccion(request: Request, env: Env, id: string): Promise<Response> {
  const alumna = await getAlumnaAutenticada(request, env);
  if (!alumna) return jsonResponse({ ok: false, error: 'No autorizado' }, 401);

  const prodId = parseInt(id, 10);
  if (!prodId) return jsonResponse({ ok: false, error: 'ID inválido' }, 400);

  try {
    const result = await env.DB.prepare(
      `SELECT id, genero, titulo, contenido, estado, creada_en, actualizada_en
       FROM producciones_alumna
       WHERE id = ? AND alumna_id = ?`
    ).bind(prodId, alumna.id).first();

    if (!result) return jsonResponse({ ok: false, error: 'No encontrada' }, 404);

    return jsonResponse({ ok: true, produccion: result });
  } catch (e: any) {
    console.error('[taller/obtener]', e);
    return jsonResponse({ ok: false, error: 'Error al obtener' }, 500);
  }
}

export async function handleActualizarProduccion(request: Request, env: Env, id: string): Promise<Response> {
  const alumna = await getAlumnaAutenticada(request, env);
  if (!alumna) return jsonResponse({ ok: false, error: 'No autorizado' }, 401);

  const prodId = parseInt(id, 10);
  if (!prodId) return jsonResponse({ ok: false, error: 'ID inválido' }, 400);

  let body: { titulo?: string; contenido?: string; estado?: string };
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ ok: false, error: 'Body inválido' }, 400);
  }

  const titulo = (body.titulo || 'Sin título').slice(0, 150);
  const contenido = (body.contenido || '').trim();
  const estado = body.estado === 'terminado' ? 'terminado' : 'borrador';

  if (!contenido) {
    return jsonResponse({ ok: false, error: 'El contenido no puede estar vacío' }, 400);
  }

  try {
    await env.DB.prepare(
      `UPDATE producciones_alumna
       SET titulo = ?, contenido = ?, estado = ?, actualizada_en = datetime('now')
       WHERE id = ? AND alumna_id = ?`
    ).bind(titulo, contenido, estado, prodId, alumna.id).run();

    return jsonResponse({ ok: true });
  } catch (e: any) {
    console.error('[taller/actualizar]', e);
    return jsonResponse({ ok: false, error: 'Error al actualizar' }, 500);
  }
}

export async function handleEliminarProduccion(request: Request, env: Env, id: string): Promise<Response> {
  const alumna = await getAlumnaAutenticada(request, env);
  if (!alumna) return jsonResponse({ ok: false, error: 'No autorizado' }, 401);

  const prodId = parseInt(id, 10);
  if (!prodId) return jsonResponse({ ok: false, error: 'ID inválido' }, 400);

  try {
    await env.DB.prepare(
      `DELETE FROM producciones_alumna WHERE id = ? AND alumna_id = ?`
    ).bind(prodId, alumna.id).run();

    return jsonResponse({ ok: true });
  } catch (e: any) {
    console.error('[taller/eliminar]', e);
    return jsonResponse({ ok: false, error: 'Error al eliminar' }, 500);
  }
}