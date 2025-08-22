import { Router } from 'express';
import { StrategiesController } from '../controllers/strategiesController';
import { StrategyService } from '../services/strategyService';
import { authenticate } from '../middleware/auth';
import { rateLimit } from '../middleware/rateLimit';
import { validateRequest } from '../middleware/validation';
import { PrismaClient } from '@prisma/client';

const router = Router();
const prisma = new PrismaClient();
const strategyService = new StrategyService(prisma);
const strategiesController = new StrategiesController(strategyService);

// 速率限制配置
const signalRateLimit = rateLimit({
  windowMs: 60 * 1000, // 1分钟
  max: 100, // 每分钟最多100个信号
  message: 'Too many signal requests'
});

const batchSignalRateLimit = rateLimit({
  windowMs: 60 * 1000, // 1分钟
  max: 10, // 每分钟最多10个批量请求
  message: 'Too many batch signal requests'
});

const generalRateLimit = rateLimit({
  windowMs: 60 * 1000, // 1分钟
  max: 200, // 每分钟最多200个请求
  message: 'Too many requests'
});

// 策略信号相关路由
router.post('/signal', 
  signalRateLimit,
  authenticate,
  validateRequest('strategySignal'),
  (req, res) => strategiesController.receiveSignal(req, res)
);

router.post('/signals/batch',
  batchSignalRateLimit,
  authenticate,
  validateRequest('batchSignals'),
  (req, res) => strategiesController.receiveBatchSignals(req, res)
);

router.get('/signals',
  generalRateLimit,
  authenticate,
  (req, res) => strategiesController.getSignalHistory(req, res)
);

router.post('/signals/reprocess',
  generalRateLimit,
  authenticate,
  (req, res) => strategiesController.reprocessSignals(req, res)
);

// 策略管理路由
router.get('/',
  generalRateLimit,
  authenticate,
  (req, res) => strategiesController.getStrategies(req, res)
);

router.get('/:strategyName/performance',
  generalRateLimit,
  authenticate,
  (req, res) => strategiesController.getStrategyPerformance(req, res)
);

// 实时统计
router.get('/stats/realtime',
  generalRateLimit,
  authenticate,
  (req, res) => strategiesController.getRealTimeStats(req, res)
);

// 策略配置管理
router.post('/config',
  generalRateLimit,
  authenticate,
  validateRequest('strategyConfig'),
  (req, res) => strategiesController.createOrUpdateConfig(req, res)
);

router.get('/config',
  generalRateLimit,
  authenticate,
  (req, res) => strategiesController.getConfigs(req, res)
);

router.delete('/config/:id',
  generalRateLimit,
  authenticate,
  (req, res) => strategiesController.deleteConfig(req, res)
);

// Webhook相关
router.post('/webhook/validate',
  generalRateLimit,
  authenticate,
  (req, res) => strategiesController.validateWebhook(req, res)
);

export default router;