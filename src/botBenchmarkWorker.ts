import type { AnalysisEngineConfig } from './analysisEngine';
import {
  analyzeBossGameFull,
  emptyGradeCounts,
  pickRandomArenaMatchup,
  simulateOneBossVsBossGame,
  type BossGameFullAnalysis,
  type BossGameSummary,
  type GradeCountsMap,
} from './botBenchmark';
import { setActiveLearnedModel, type LearnedBossModel } from './botLearnedModel';
import type { ReplayFrame } from './matchHistory';
import { extractIndexedPositions, type IndexedFramePosition } from './positionArchive';

export interface SimulatedGamePayload {
  summary: BossGameSummary;
  frames: ReplayFrame[];
}

export type BenchmarkWorkerRequest =
  | {
      type: 'simulate';
      workerId: number;
      gameId: number;
      maxPlies: number;
      learnedModel?: LearnedBossModel;
    }
  | {
      type: 'analyze';
      workerId: number;
      gameId: number;
      payload: SimulatedGamePayload;
      config: AnalysisEngineConfig;
    }
  | {
      type: 'stop';
    };

export type BenchmarkWorkerResponse =
  | {
      type: 'simulated';
      workerId: number;
      gameId: number;
      payload: SimulatedGamePayload;
    }
  | {
      type: 'analyzed';
      workerId: number;
      gameId: number;
      summary: BossGameSummary;
      analysis: BossGameFullAnalysis;
      whiteGrades: GradeCountsMap;
      blackGrades: GradeCountsMap;
      indexedPositions: IndexedFramePosition[];
      elapsedMs: number;
    }
  | {
      type: 'error';
      workerId: number;
      stage: 'simulate' | 'analyze';
      gameId: number;
      message: string;
    };

function mergeCounts(target: GradeCountsMap, add: GradeCountsMap): void {
  (Object.keys(add) as Array<keyof GradeCountsMap>).forEach((k) => {
    target[k] += add[k] ?? 0;
  });
}

let stopped = false;

self.onmessage = (event: MessageEvent<BenchmarkWorkerRequest>) => {
  const msg = event.data;

  if (msg.type === 'stop') {
    stopped = true;
    return;
  }

  if (msg.type === 'simulate') {
    stopped = false;
    try {
      if (msg.learnedModel) {
        setActiveLearnedModel(msg.learnedModel);
      }
      const pair = pickRandomArenaMatchup();
      const res = simulateOneBossVsBossGame(pair, msg.maxPlies);
      if (stopped) return;
      const summary: BossGameSummary = {
        winner: res.winner,
        reason: res.reason,
        whiteBotId: res.whiteBotId,
        whiteBotName: res.whiteBotName,
        whiteBotShort: res.whiteBotShort,
        whiteBotCategory: res.whiteBotCategory,
        whiteBotElo: res.whiteBotElo,
        blackBotId: res.blackBotId,
        blackBotName: res.blackBotName,
        blackBotShort: res.blackBotShort,
        blackBotCategory: res.blackBotCategory,
        blackBotElo: res.blackBotElo,
        moves: res.moves,
        whiteSnipers: res.whiteSnipers,
        blackSnipers: res.blackSnipers,
        sniperShots: res.sniperShots,
        whiteHypnotists: res.whiteHypnotists,
        blackHypnotists: res.blackHypnotists,
        hypnosisCasts: res.hypnosisCasts,
        wallPawnsBuilt: res.wallPawnsBuilt,
        durationMs: res.durationMs,
      };
      const out: BenchmarkWorkerResponse = {
        type: 'simulated',
        workerId: msg.workerId,
        gameId: msg.gameId,
        payload: {
          summary,
          frames: res.frames,
        },
      };
      self.postMessage(out);
    } catch (err) {
      const fail: BenchmarkWorkerResponse = {
        type: 'error',
        workerId: msg.workerId,
        stage: 'simulate',
        gameId: msg.gameId,
        message: err instanceof Error ? err.message : 'Lỗi mô phỏng ván đấu Boss Thôi Miên',
      };
      self.postMessage(fail);
    }
    return;
  }

  if (msg.type === 'analyze') {
    stopped = false;
    try {
      const started = Date.now();
      const analysis = analyzeBossGameFull(msg.payload.frames, msg.config);
      if (stopped) return;

      const whiteGrades = emptyGradeCounts();
      const blackGrades = emptyGradeCounts();
      mergeCounts(whiteGrades, analysis.whiteCounts);
      mergeCounts(blackGrades, analysis.blackCounts);

      const indexedPositions = extractIndexedPositions(msg.payload.frames);

      const out: BenchmarkWorkerResponse = {
        type: 'analyzed',
        workerId: msg.workerId,
        gameId: msg.gameId,
        summary: {
          ...msg.payload.summary,
          durationMs: msg.payload.summary.durationMs + (Date.now() - started),
        },
        analysis,
        whiteGrades,
        blackGrades,
        indexedPositions,
        elapsedMs: Math.max(1, Date.now() - started),
      };
      self.postMessage(out);
    } catch (err) {
      const fail: BenchmarkWorkerResponse = {
        type: 'error',
        workerId: msg.workerId,
        stage: 'analyze',
        gameId: msg.gameId,
        message: err instanceof Error ? err.message : 'Lỗi phân tích ván đấu Boss Thôi Miên',
      };
      self.postMessage(fail);
    }
  }
};
