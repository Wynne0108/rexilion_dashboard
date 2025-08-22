import { Request, Response } from 'express';
import { StrategyService } from '../services/strategyService';
import { 
  StrategySignalRequest, 
  StrategySignalQuery,
  BatchSignalRequest,
  StrategyConfigRequest
} from '../types/strategy';
import { ApiError } from '../utils/errors';
import { validateStrategySignal, validateBatchSignals } from '../middleware/validation';

export class StrategiesController {
  constructor(private strategyService: StrategyService) {}

  // 接收策略信号 - POST /api/strategies/signal
  async receiveSignal(req: Request, res: Response): Promise<void> {
    try {
      const signalData: StrategySignalRequest = req.body;
      
      // 验证请求数据
      const validation = validateStrategySignal(signalData);
      if (!validation.isValid) {
        res.status(400).json({
          success: false,
          message: 'Invalid signal data',
          errors: validation.errors
        });
        return;
      }
      
      // 验证portfolio权限
      const userId = req.user?.id; // 从认证中间件获取
      if (!await this.strategyService.hasPortfolioAccess(userId, signalData.portfolio_id)) {
        res.status(403).json({
          success: false,
          message: 'Access denied to portfolio'
        });
        return;
      }
      
      // 处理信号
      const result = await this.strategyService.processSignal(signalData);
      
      res.status(201).json({
        success: true,
        signal_id: result.id,
        message: 'Signal received and processed successfully'
      });
      
    } catch (error) {
      console.error('Error processing strategy signal:', error);
      
      if (error instanceof ApiError) {
        res.status(error.statusCode).json({
          success: false,
          message: error.message,
          errors: error.details
        });
      } else {
        res.status(500).json({
          success: false,
          message: 'Internal server error'
        });
      }
    }
  }

  // 批量接收策略信号 - POST /api/strategies/signals/batch
  async receiveBatchSignals(req: Request, res: Response): Promise<void> {
    try {
      const batchData: BatchSignalRequest = req.body;
      
      // 验证批量数据
      const validation = validateBatchSignals(batchData);
      if (!validation.isValid) {
        res.status(400).json({
          success: false,
          message: 'Invalid batch signal data',
          errors: validation.errors
        });
        return;
      }
      
      const userId = req.user?.id;
      const result = await this.strategyService.processBatchSignals(batchData, userId);
      
      res.status(201).json(result);
      
    } catch (error) {
      console.error('Error processing batch signals:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to process batch signals'
      });
    }
  }

  // 获取策略信号历史 - GET /api/strategies/signals
  async getSignalHistory(req: Request, res: Response): Promise<void> {
    try {
      const query: StrategySignalQuery = {
        portfolio_id: req.query.portfolio_id ? parseInt(req.query.portfolio_id as string) : undefined,
        strategy_name: req.query.strategy_name as string,
        symbol: req.query.symbol as string,
        signal_type: req.query.signal_type as 'open' | 'close',
        side: req.query.side as 'buy' | 'sell' | 'long' | 'short',
        start_date: req.query.start_date as string,
        end_date: req.query.end_date as string,
        limit: req.query.limit ? parseInt(req.query.limit as string) : 50,
        offset: req.query.offset ? parseInt(req.query.offset as string) : 0
      };
      
      const userId = req.user?.id;
      const result = await this.strategyService.getSignalHistory(query, userId);
      
      res.json(result);
      
    } catch (error) {
      console.error('Error fetching signal history:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to fetch signal history'
      });
    }
  }

  // 获取策略列表和指标 - GET /api/strategies
  async getStrategies(req: Request, res: Response): Promise<void> {
    try {
      const portfolioId = req.query.portfolio_id ? parseInt(req.query.portfolio_id as string) : undefined;
      const userId = req.user?.id;
      
      const result = await this.strategyService.getStrategies(userId, portfolioId);
      
      res.json(result);
      
    } catch (error) {
      console.error('Error fetching strategies:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to fetch strategies'
      });
    }
  }

  // 获取策略性能分析 - GET /api/strategies/:strategyName/performance
  async getStrategyPerformance(req: Request, res: Response): Promise<void> {
    try {
      const { strategyName } = req.params;
      const portfolioId = req.query.portfolio_id ? parseInt(req.query.portfolio_id as string) : undefined;
      const timeframe = req.query.timeframe as string || '30d';
      const userId = req.user?.id;
      
      if (portfolioId && !await this.strategyService.hasPortfolioAccess(userId, portfolioId)) {
        res.status(403).json({
          success: false,
          message: 'Access denied to portfolio'
        });
        return;
      }
      
      const performance = await this.strategyService.getStrategyPerformance(
        strategyName, 
        portfolioId, 
        timeframe,
        userId
      );
      
      res.json(performance);
      
    } catch (error) {
      console.error('Error fetching strategy performance:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to fetch strategy performance'
      });
    }
  }

  // 获取实时统计 - GET /api/strategies/stats/realtime
  async getRealTimeStats(req: Request, res: Response): Promise<void> {
    try {
      const portfolioId = req.query.portfolio_id ? parseInt(req.query.portfolio_id as string) : undefined;
      const userId = req.user?.id;
      
      const stats = await this.strategyService.getRealTimeStats(userId, portfolioId);
      
      res.json(stats);
      
    } catch (error) {
      console.error('Error fetching real-time stats:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to fetch real-time stats'
      });
    }
  }

  // 创建或更新策略配置 - POST /api/strategies/config
  async createOrUpdateConfig(req: Request, res: Response): Promise<void> {
    try {
      const configData: StrategyConfigRequest = req.body;
      const userId = req.user?.id;
      
      // 验证portfolio权限
      if (!await this.strategyService.hasPortfolioAccess(userId, configData.portfolio_id)) {
        res.status(403).json({
          success: false,
          message: 'Access denied to portfolio'
        });
        return;
      }
      
      const config = await this.strategyService.createOrUpdateConfig(configData, userId);
      
      res.status(201).json({
        success: true,
        config
      });
      
    } catch (error) {
      console.error('Error creating/updating strategy config:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to create/update strategy config'
      });
    }
  }

  // 获取策略配置 - GET /api/strategies/config
  async getConfigs(req: Request, res: Response): Promise<void> {
    try {
      const portfolioId = req.query.portfolio_id ? parseInt(req.query.portfolio_id as string) : undefined;
      const strategyName = req.query.strategy_name as string;
      const userId = req.user?.id;
      
      const configs = await this.strategyService.getConfigs(userId, portfolioId, strategyName);
      
      res.json({
        success: true,
        configs
      });
      
    } catch (error) {
      console.error('Error fetching strategy configs:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to fetch strategy configs'
      });
    }
  }

  // 删除策略配置 - DELETE /api/strategies/config/:id
  async deleteConfig(req: Request, res: Response): Promise<void> {
    try {
      const configId = parseInt(req.params.id);
      const userId = req.user?.id;
      
      const success = await this.strategyService.deleteConfig(configId, userId);
      
      if (success) {
        res.json({
          success: true,
          message: 'Strategy config deleted successfully'
        });
      } else {
        res.status(404).json({
          success: false,
          message: 'Strategy config not found or access denied'
        });
      }
      
    } catch (error) {
      console.error('Error deleting strategy config:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to delete strategy config'
      });
    }
  }

  // 验证webhook - POST /api/strategies/webhook/validate
  async validateWebhook(req: Request, res: Response): Promise<void> {
    try {
      const { webhook_url, webhook_secret, strategy_name } = req.body;
      
      const result = await this.strategyService.validateWebhook(
        webhook_url, 
        webhook_secret, 
        strategy_name
      );
      
      res.json(result);
      
    } catch (error) {
      console.error('Error validating webhook:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to validate webhook'
      });
    }
  }

  // 重新处理未处理的信号 - POST /api/strategies/signals/reprocess
  async reprocessSignals(req: Request, res: Response): Promise<void> {
    try {
      const { signal_ids } = req.body;
      const userId = req.user?.id;
      
      const result = await this.strategyService.reprocessSignals(signal_ids, userId);
      
      res.json({
        success: true,
        reprocessed: result.successful,
        failed: result.failed,
        results: result.results
      });
      
    } catch (error) {
      console.error('Error reprocessing signals:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to reprocess signals'
      });
    }
  }
}