/**
 * Worker API para web-educativa
 */

import {
  handleLogin,
  handleLogout,
  handleMe,
  handlePerfil,
  type Env as EnvAuth,
} from './routes/auth';

import {
  handleCompletarLeccion,
  handleResumenProgreso,
  handleProgresoCompleto,
  handleEstadoLeccion,
  handleRacha,
  handleLogros,
  handleProgresoPorMateria,
  handleRegistrarRespuesta,
  handleActualizarAvance,
  handleMisRespuestas,
  handleInformeApoderado,
} from './routes/progreso';

import {
  handleAdminLogin,
  handleAdminLogout,
  handleAdminMe,
  type Env as EnvAdmin,
} from './routes/admin';

import {
  handleListarClases,
  handleCrearClase,
  handleActualizarClase,
} from './routes/admin-clases';

import {
  handleTallerChat,
  handleGuardarProduccion,
  handleListarProducciones,
  handleObtenerProduccion,
  handleActualizarProduccion,
  handleEliminarProduccion,
} from './routes/taller';


import {
  handleListarAlumnas,
  handleCrearAlumna,
  handleResetearPassword,
  handleProgresoAlumna,
  handleActualizarAlumna,
} from './routes/admin-alumnas';

import { handleEstadisticas } from './routes/admin-estadisticas';
import {
  handleMetricasResumen,
  handleMetricasPorError,
  handleMetricasPorDia,
  handleMetricasPorAlumna,
} from './routes/admin-metricas';
import { handleTestEmail } from './routes/admin-email';
import { handleRegistrarIntento } from './routes/tutor';

// NUEVO: Importar el tutor docente
import { handleDocenteChat, handleGuardarLeccion } from './routes/docente';
import { handlePortafolio } from './routes/progreso';

import type { EnvEmail } from './lib/email';

type Env = EnvAuth & EnvAdmin & EnvEmail & { 
  DB: D1Database; 
  ENVIRONMENT: string; 
  APP_NAME: string;
  ADMIN_EMAIL: string;
  INTENTOS_SALT: string;
  GROQ_API_KEY: string; // NUEVO: Agregamos la llave de Groq
};

export default {
  async fetch(
    request: Request,
    env: Env,
    ctx: ExecutionContext
  ): Promise<Response> {
    const url = new URL(request.url);
    const path = url.pathname;
    const method = request.method;

    if (method === 'OPTIONS') {
      return new Response(null, {
        headers: {
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
          'Access-Control-Allow-Headers': 'Content-Type, Authorization',
          'Access-Control-Max-Age': '86400',
        },
      });
    }

    try {
      // ---------- Health ----------
      if (path === '/api/health' && method === 'GET') {
        const dbTest = await env.DB.prepare('SELECT 1 as ok').first();
        return json({
          status: 'ok',
          worker: 'web-educativa-api',
          environment: env.ENVIRONMENT,
          app: env.APP_NAME,
          database: dbTest ? 'connected' : 'error',
          timestamp: new Date().toISOString(),
        });
      }

      // ---------- Info ----------
      if (path === '/api' && method === 'GET') {
        return json({
          name: 'web-educativa-api',
          version: '1.8.0',
          endpoints: [
            'GET    /api/health',
            'POST   /api/auth/login',
            'POST   /api/auth/logout',
            'GET    /api/auth/me',
            'GET    /api/auth/perfil',
            'POST   /api/progreso/completar',
            'GET    /api/progreso/resumen',
            'GET    /api/progreso/completo',
            'GET    /api/progreso/leccion/:id',
            'GET    /api/progreso/racha',
            'GET    /api/progreso/logros',
            'GET    /api/progreso/por-materia',
            'POST   /api/admin/login',
            'POST   /api/admin/logout',
            'GET    /api/admin/me',
            'POST   /api/admin/test-email',
            'GET    /api/admin/clases',
            'POST   /api/admin/clases',
            'PATCH  /api/admin/clases/:id',
            'GET    /api/admin/alumnas',
            'POST   /api/admin/alumnas',
            'POST   /api/admin/alumnas/:id/resetear-password',
            'GET    /api/admin/alumnas/:id/progreso',
            'POST   /api/progreso/completar  (ahora notifica al admin)',
            'POST   /api/tutor/registrar-intento',
            'POST   /api/docente/chat', // NUEVO
          ],
        });
      }

      // ---------- Docente (Tutor IA) ----------
      if (path === '/api/docente/chat' && method === 'POST') {
        return await handleDocenteChat(request, env);
      }

      // ---------- Docente (Guardar Lección) ----------
      if (path === '/api/docente/guardar-leccion' && method === 'POST') {
        return await handleGuardarLeccion(request, env);
      }

      // ---------- Auth (alumnas) ----------
      if (path === '/api/auth/login' && method === 'POST') {
        return await handleLogin(request, env);
      }
      if (path === '/api/auth/logout' && method === 'POST') {
        return await handleLogout(request, env);
      }
      if (path === '/api/auth/me' && method === 'GET') {
        return await handleMe(request, env);
      }
      if (path === '/api/auth/perfil' && method === 'GET') {
        return await handlePerfil(request, env);
      }

      // ---------- Progreso ----------
      if (path === '/api/progreso/completar' && method === 'POST') {
        return await handleCompletarLeccion(request, env, ctx);
      }
      if (path === '/api/progreso/resumen' && method === 'GET') {
        return await handleResumenProgreso(request, env);
      }
      if (path === '/api/progreso/completo' && method === 'GET') {
        return await handleProgresoCompleto(request, env);
      }

      const matchLeccion = path.match(/^\/api\/progreso\/leccion\/([^\/]+)$/);
      if (matchLeccion && method === 'GET') {
        return await handleEstadoLeccion(request, env, matchLeccion[1]);
      }


    // NUEVO: Informe PDF
    if (path === '/api/progreso/informe' && method === 'GET') {
      return await handleInformeApoderado(request, env);
    }

      // ---------- Progreso (Semana 1: racha, logros, por materia) ----------
      if (path === '/api/progreso/racha' && method === 'GET') {
        return await handleRacha(request, env);
      }
      if (path === '/api/progreso/logros' && method === 'GET') {
        return await handleLogros(request, env);
      }
      if (path === '/api/progreso/por-materia' && method === 'GET') {
        return await handleProgresoPorMateria(request, env);
      }

        if (path === '/api/progreso/portafolio' && method === 'GET') {
         return await handlePortafolio(request, env);
}


      // NUEVO: consultar respuestas de una lección
      const matchMisRespuestas = path.match(/^\/api\/progreso\/mis-respuestas\/([^\/]+)$/);
      if (matchMisRespuestas && method === 'GET') {
        return await handleMisRespuestas(request, env, matchMisRespuestas[1]);
      }

    // NUEVO: rutas de respuestas y avance
      if (path === '/api/progreso/registrar-respuesta' && method === 'POST') {
        return await handleRegistrarRespuesta(request, env);
      }
      if (path === '/api/progreso/actualizar-avance' && method === 'POST') {
        return await handleActualizarAvance(request, env, ctx);
      }


      // ---------- Tutor ----------
      if (path === '/api/tutor/registrar-intento' && method === 'POST') {
        return await handleRegistrarIntento(request, env);
      }

      // ---------- Admin: auth ----------
      if (path === '/api/admin/login' && method === 'POST') {
        return await handleAdminLogin(request, env);
      }
      if (path === '/api/admin/logout' && method === 'POST') {
        return await handleAdminLogout(request, env);
      }
      if (path === '/api/admin/me' && method === 'GET') {
        return await handleAdminMe(request, env);
      }
      if (path === '/api/admin/estadisticas' && method === 'GET') {
        return await handleEstadisticas(request, env);
      }

      // ---------- Admin: métricas del motor de errores ----------
      if (path === '/api/admin/metricas/resumen' && method === 'GET') {
        return await handleMetricasResumen(request, env);
      }
      if (path === '/api/admin/metricas/por-error' && method === 'GET') {
        return await handleMetricasPorError(request, env);
      }
      if (path === '/api/admin/metricas/por-dia' && method === 'GET') {
        return await handleMetricasPorDia(request, env);
      }
      if (path === '/api/admin/metricas/por-alumna' && method === 'GET') {
        return await handleMetricasPorAlumna(request, env);
      }

      // ---------- Admin: email ----------
      if (path === '/api/admin/test-email' && method === 'POST') {
        return await handleTestEmail(request, env);
      }

      // ---------- Admin: clases ----------
      if (path === '/api/admin/clases' && method === 'GET') {
        return await handleListarClases(request, env);
      }
      if (path === '/api/admin/clases' && method === 'POST') {
        return await handleCrearClase(request, env);
      }

      const matchClase = path.match(/^\/api\/admin\/clases\/(\d+)$/);
      if (matchClase && method === 'PATCH') {
        return await handleActualizarClase(request, env, matchClase[1]);
      }


// ---------- Taller de Escritura ----------
if (path === '/api/taller/chat' && method === 'POST') {
  return await handleTallerChat(request, env);
}
if (path === '/api/taller/producciones' && method === 'POST') {
  return await handleGuardarProduccion(request, env);
}
if (path === '/api/taller/producciones' && method === 'GET') {
  return await handleListarProducciones(request, env);
}
if (path.startsWith('/api/taller/producciones/') && method === 'GET') {
  const id = path.split('/').pop() || '';
  return await handleObtenerProduccion(request, env, id);
}
if (path.startsWith('/api/taller/producciones/') && method === 'PATCH') {
  const id = path.split('/').pop() || '';
  return await handleActualizarProduccion(request, env, id);
}
if (path.startsWith('/api/taller/producciones/') && method === 'DELETE') {
  const id = path.split('/').pop() || '';
  return await handleEliminarProduccion(request, env, id);
}

      // ---------- Admin: alumnas ----------
      if (path === '/api/admin/alumnas' && method === 'GET') {
        return await handleListarAlumnas(request, env);
      }
      if (path === '/api/admin/alumnas' && method === 'POST') {
        return await handleCrearAlumna(request, env);
      }

      const matchResetPass = path.match(
        /^\/api\/admin\/alumnas\/(\d+)\/resetear-password$/
      );
      if (matchResetPass && method === 'POST') {
        return await handleResetearPassword(request, env, matchResetPass[1]);
      }

      const matchProgAlumna = path.match(
        /^\/api\/admin\/alumnas\/(\d+)\/progreso$/
      );
      if (matchProgAlumna && method === 'GET') {
        return await handleProgresoAlumna(request, env, matchProgAlumna[1]);
      }

      const matchAlumna = path.match(/^\/api\/admin\/alumnas\/(\d+)$/);
      if (matchAlumna && method === 'PATCH') {
        return await handleActualizarAlumna(request, env, matchAlumna[1]);
      }

      // ---------- 404 ----------
      return json({ error: 'Not Found', path, method }, 404);
    } catch (error) {
      console.error('Worker error:', error);
      return json(
        {
          error: 'Internal Server Error',
          message: error instanceof Error ? error.message : 'Unknown error',
        },
        500
      );
    }
  },
};

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
    },
  });
}
