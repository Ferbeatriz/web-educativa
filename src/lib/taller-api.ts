// src/lib/taller-api.ts

import { getToken } from './auth';

const API_URL =
  import.meta.env.PUBLIC_API_URL ||
  'https://web-educativa-api.ferbeatriz.workers.dev';

export interface Produccion {
  id: number;
  genero: string;
  titulo: string;
  estado: 'borrador' | 'terminado';
  creada_en: string;
  actualizada_en: string;
}

export interface ProduccionCompleta extends Produccion {
  contenido: string;
}

export async function chatTaller(
  mensaje: string,
  historial: Array<{ role: 'user' | 'assistant'; content: string }> = [],
  genero = 'cuento'
): Promise<{ ok: boolean; reply?: string; error?: string }> {
  const token = getToken();
  if (!token) return { ok: false, error: 'Sin sesión' };
  const res = await fetch(`${API_URL}/api/taller/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ mensaje, historial, genero }),
  });
  return await res.json();
}

export async function guardarProduccion(payload: {
  genero: string;
  titulo: string;
  contenido: string;
  estado: 'borrador' | 'terminado';
}): Promise<{ ok: boolean; id?: number; error?: string }> {
  const token = getToken();
  if (!token) return { ok: false, error: 'Sin sesión' };
  const res = await fetch(`${API_URL}/api/taller/producciones`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(payload),
  });
  return await res.json();
}

export async function listarProducciones(): Promise<{
  ok: boolean;
  producciones?: Produccion[];
  error?: string;
}> {
  const token = getToken();
  if (!token) return { ok: false, error: 'Sin sesión' };
  const res = await fetch(`${API_URL}/api/taller/producciones`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return await res.json();
}

export async function obtenerProduccion(id: number): Promise<{
  ok: boolean;
  produccion?: ProduccionCompleta;
  error?: string;
}> {
  const token = getToken();
  if (!token) return { ok: false, error: 'Sin sesión' };
  const res = await fetch(`${API_URL}/api/taller/producciones/${id}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return await res.json();
}

export async function actualizarProduccion(
  id: number,
  payload: { titulo: string; contenido: string; estado: 'borrador' | 'terminado' }
): Promise<{ ok: boolean; error?: string }> {
  const token = getToken();
  if (!token) return { ok: false, error: 'Sin sesión' };
  const res = await fetch(`${API_URL}/api/taller/producciones/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(payload),
  });
  return await res.json();
}

export async function eliminarProduccion(id: number): Promise<{ ok: boolean; error?: string }> {
  const token = getToken();
  if (!token) return { ok: false, error: 'Sin sesión' };
  const res = await fetch(`${API_URL}/api/taller/producciones/${id}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  return await res.json();
}