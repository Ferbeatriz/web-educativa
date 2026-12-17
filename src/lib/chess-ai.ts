// src/lib/chess-ai.ts
import { Chess } from 'chess.js';

type Nivel = 'facil' | 'intermedio' | 'dificil';

const VALOR: Record<string, number> = {
  p: 100, n: 320, b: 330, r: 500, q: 900, k: 0,
};

// Tablas de posición (fila 0 = fila 8, desde perspectiva de blancas)
const PST: Record<string, number[][]> = {
  p: [
    [0,0,0,0,0,0,0,0],
    [50,50,50,50,50,50,50,50],
    [10,10,20,30,30,20,10,10],
    [5,5,10,25,25,10,5,5],
    [0,0,0,20,20,0,0,0],
    [5,-5,-10,0,0,-10,-5,5],
    [5,10,10,-20,-20,10,10,5],
    [0,0,0,0,0,0,0,0],
  ],
  n: [
    [-50,-40,-30,-30,-30,-30,-40,-50],
    [-40,-20,0,0,0,0,-20,-40],
    [-30,0,10,15,15,10,0,-30],
    [-30,5,15,20,20,15,5,-30],
    [-30,0,15,20,20,15,0,-30],
    [-30,5,10,15,15,10,5,-30],
    [-40,-20,0,5,5,0,-20,-40],
    [-50,-40,-30,-30,-30,-30,-40,-50],
  ],
  b: [
    [-20,-10,-10,-10,-10,-10,-10,-20],
    [-10,0,0,0,0,0,0,-10],
    [-10,0,5,10,10,5,0,-10],
    [-10,5,5,10,10,5,5,-10],
    [-10,0,10,10,10,10,0,-10],
    [-10,10,10,10,10,10,10,-10],
    [-10,5,0,0,0,0,5,-10],
    [-20,-10,-10,-10,-10,-10,-10,-20],
  ],
  r: [
    [0,0,0,0,0,0,0,0],
    [5,10,10,10,10,10,10,5],
    [-5,0,0,0,0,0,0,-5],
    [-5,0,0,0,0,0,0,-5],
    [-5,0,0,0,0,0,0,-5],
    [-5,0,0,0,0,0,0,-5],
    [-5,0,0,0,0,0,0,-5],
    [0,0,0,5,5,0,0,0],
  ],
  q: [
    [-20,-10,-10,-5,-5,-10,-10,-20],
    [-10,0,0,0,0,0,0,-10],
    [-10,0,5,5,5,5,0,-10],
    [-5,0,5,5,5,5,0,-5],
    [0,0,5,5,5,5,0,-5],
    [-10,5,5,5,5,5,0,-10],
    [-10,0,5,0,0,0,0,-10],
    [-20,-10,-10,-5,-5,-10,-10,-20],
  ],
  k: [
    [-30,-40,-40,-50,-50,-40,-40,-30],
    [-30,-40,-40,-50,-50,-40,-40,-30],
    [-30,-40,-40,-50,-50,-40,-40,-30],
    [-30,-40,-40,-50,-50,-40,-40,-30],
    [-20,-30,-30,-40,-40,-30,-30,-20],
    [-10,-20,-20,-20,-20,-20,-20,-10],
    [20,20,0,0,0,0,20,20],
    [20,30,10,0,0,10,30,20],
  ],
};

function evaluarBlancas(game: Chess): number {
  const tablero = game.board();
  let score = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const sq = tablero[r][c];
      if (!sq) continue;
      const tipo = sq.type;
      const val = VALOR[tipo] ?? 0;
      const pstRow = sq.color === 'w' ? r : 7 - r;
      const pstCol = sq.color === 'w' ? c : 7 - c;
      const pst = PST[tipo]?.[pstRow]?.[pstCol] ?? 0;
      const total = val + pst;
      if (sq.color === 'w') score += total;
      else score -= total;
    }
  }
  return score;
}

function evaluarDesdeTurno(game: Chess): number {
  const blanco = evaluarBlancas(game);
  return game.turn() === 'w' ? blanco : -blanco;
}

function ordenarMovimientos(movs: any[]): any[] {
  return movs
    .map((m) => ({
      m,
      score: (m.captured ? (VALOR[m.captured] ?? 0) : 0) + (m.promotion ? 800 : 0),
    }))
    .sort((a, b) => b.score - a.score)
    .map((x) => x.m);
}

function negamax(game: Chess, depth: number, alpha: number, beta: number): number {
  if (game.isCheckmate()) return -100000 - depth;
  if (game.isDraw()) return 0;
  if (depth === 0) return evaluarDesdeTurno(game);

  const movs = ordenarMovimientos(game.moves({ verbose: true }) as any[]);
  let best = -Infinity;
  for (const m of movs) {
    try {
      game.move({ from: m.from, to: m.to, promotion: m.promotion });
    } catch {
      continue;
    }
    const score = -negamax(game, depth - 1, -beta, -alpha);
    game.undo();
    if (score > best) best = score;
    if (best > alpha) alpha = best;
    if (alpha >= beta) break;
  }
  return best;
}

export function buscarMejorMovimiento(
  fen: string,
  nivel: Nivel
): { from: string; to: string; promotion?: string } | null {
  const game = new Chess(fen);
  if (game.isGameOver()) return null;

  const movs = game.moves({ verbose: true }) as any[];
  if (movs.length === 0) return null;

  if (nivel === 'facil') {
    const m = movs[Math.floor(Math.random() * movs.length)];
    return { from: m.from, to: m.to, promotion: m.promotion };
  }

  const depth = nivel === 'intermedio' ? 2 : 3;
  const ordenados = ordenarMovimientos(movs);
  let alpha = -Infinity;
  const beta = Infinity;
  let bestScore = -Infinity;
  let mejores: any[] = [];

  for (const m of ordenados) {
    try {
      game.move({ from: m.from, to: m.to, promotion: m.promotion });
    } catch {
      continue;
    }
    const score = -negamax(game, depth - 1, -beta, -alpha);
    game.undo();
    if (score > bestScore) {
      bestScore = score;
      mejores = [m];
    } else if (score === bestScore) {
      mejores.push(m);
    }
    if (bestScore > alpha) alpha = bestScore;
  }

  if (mejores.length === 0) return null;
  const elegido = mejores[Math.floor(Math.random() * mejores.length)];
  return { from: elegido.from, to: elegido.to, promotion: elegido.promotion };
}