import { PrismaClient } from '@prisma/client';
import { 
  StrategySignalRequest,
  StrategySignalQuery,
  StrategySignalListResponse,
  StrategySignalItem,
  StrategyMetrics,
  StrategyListResponse,
  StrategyPerformance,
  StrategyConfig,
  StrategyConfigRequest,
  BatchSignalRequest,
  BatchSignalResponse,
  RealTimeStats,
  WebhookValidation
} from '../types/strategy';
import { ApiError } from '../utils/errors';
import axios from 'axios';
import crypto from 'crypto';

export class StrategyService {
  constructor(private prisma: PrismaClient) {}

  // 处理单个策略信号
  async processSignal(signalData: StrategySignalRequest): Promise<{ id: number }> {
    try {
      // 验证portfolio是否存在
      const portfolio = await this.prisma.portfolio.findUnique({
        where: { id: signalData.portfolio_id }
      });

      if (!portfolio) {
        throw new ApiError('Portfolio not found', 404);
      }

      // 创建策略信号记录
      const signal = await this.prisma.strategySignal.create({
        data: {
          portfolioId: signalData.portfolio_id,
          strategyName: signalData.strategy_name,
          symbol: signalData.symbol.toUpperCase(),
          signalType: signalData.signal_type === 'open' ? 'OPEN' : 'CLOSE',
          side: signalData.side.toUpperCase() as 'BUY' | 'SELL',
          quantity: signalData.quantity ? signalData.quantity.toString() : null,
          price: signalData.price ? signalData.price.toString() : null,
          pnl: signalData.pnl ? signalData.pnl.toString() : null,
          metadata: signalData.metadata || null,
          timestamp: signalData.timestamp ? new Date(signalData.timestamp) : new Date(),
          processed: false
        }
      });

      // 异步处理信号（发送到队列或立即处理）
      this.processSignalAsync(signal.id).catch(error => {
        console.error('Error processing signal async:', error);
      });

      return { id: signal.id };

    } catch (error) {
      console.error('Error creating strategy signal:', error);
      if (error instanceof ApiError) {
        throw error;
      }
      throw new ApiError('Failed to process signal', 500);
    }
  }

  // 批量处理策略信号
  async processBatchSignals(batchData: BatchSignalRequest, userId: number): Promise<BatchSignalResponse> {
    const batchId = batchData.batch_id || crypto.randomUUID();
    const results: BatchSignalResponse['results'] = [];
    let successful = 0;
    let failed = 0;

    for (let i = 0; i < batchData.signals.length; i++) {
      const signal = batchData.signals[i];
      
      try {
        // 验证用户对portfolio的权限
        if (!await this.hasPortfolioAccess(userId, signal.portfolio_id)) {
          results.push({
            index: i,
            success: false,
            error: 'Access denied to portfolio'
          });
          failed++;
          continue;
        }

        const result = await this.processSignal(signal);
        results.push({
          index: i,
          success: true,
          signal_id: result.id
        });
        successful++;

      } catch (error) {
        results.push({
          index: i,
          success: false,
          error: error instanceof Error ? error.message : 'Unknown error'
        });
        failed++;
      }
    }

    return {
      batch_id: batchId,
      total_signals: batchData.signals.length,
      successful,
      failed,
      results
    };
  }

  // 获取策略信号历史
  async getSignalHistory(query: StrategySignalQuery, userId: number): Promise<StrategySignalListResponse> {
    const where: any = {};
    
    // 构建查询条件
    if (query.portfolio_id) {
      // 验证用户权限
      if (!await this.hasPortfolioAccess(userId, query.portfolio_id)) {
        throw new ApiError('Access denied to portfolio', 403);
      }
      where.portfolioId = query.portfolio_id;
    } else {
      // 只查询用户有权限的portfolio
      const userPortfolios = await this.prisma.portfolio.findMany({
        where: { userId },
        select: { id: true }
      });
      where.portfolioId = { in: userPortfolios.map(p => p.id) };
    }

    if (query.strategy_name) where.strategyName = query.strategy_name;
    if (query.symbol) where.symbol = query.symbol.toUpperCase();
    if (query.signal_type) where.signalType = query.signal_type.toUpperCase();
    if (query.side) where.side = query.side.toUpperCase();

    if (query.start_date || query.end_date) {
      where.timestamp = {};
      if (query.start_date) where.timestamp.gte = new Date(query.start_date);
      if (query.end_date) where.timestamp.lte = new Date(query.end_date);
    }

    const [signals, total] = await Promise.all([
      this.prisma.strategySignal.findMany({
        where,
        include: {
          portfolio: {
            select: { name: true }
          }
        },
        orderBy: { timestamp: 'desc' },
        take: query.limit || 50,
        skip: query.offset || 0
      }),
      this.prisma.strategySignal.count({ where })
    ]);

    const items: StrategySignalItem[] = signals.map(signal => ({
      id: signal.id,
      portfolio_id: signal.portfolioId,
      portfolio_name: signal.portfolio.name,
      strategy_name: signal.strategyName,
      symbol: signal.symbol,
      signal_type: signal.signalType.toLowerCase() as 'open' | 'close',
      side: signal.side.toLowerCase() as 'buy' | 'sell',
      quantity: signal.quantity ? parseFloat(signal.quantity) : undefined,
      price: signal.price ? parseFloat(signal.price) : undefined,
      pnl: signal.pnl ? parseFloat(signal.pnl) : undefined,
      metadata: signal.metadata as Record<string, any> || undefined,
      timestamp: signal.timestamp.toISOString(),
      processed: signal.processed,
      created_at: signal.createdAt.toISOString()
    }));

    const limit = query.limit || 50;
    const offset = query.offset || 0;
    const page = Math.floor(offset / limit) + 1;

    return {
      signals: items,
      total,
      page,
      limit,
      has_more: offset + limit < total
    };
  }

  // 获取策略列表和指标
  async getStrategies(userId: number, portfolioId?: number): Promise<StrategyListResponse> {
    const where: any = {};
    
    if (portfolioId) {
      if (!await this.hasPortfolioAccess(userId, portfolioId)) {
        throw new ApiError('Access denied to portfolio', 403);
      }
      where.portfolioId = portfolioId;
    } else {
      const userPortfolios = await this.prisma.portfolio.findMany({
        where: { userId },
        select: { id: true }
      });
      where.portfolioId = { in: userPortfolios.map(p => p.id) };
    }

    // 获取策略统计
    const strategiesStats = await this.prisma.strategySignal.groupBy({
      by: ['strategyName', 'portfolioId'],
      where,
      _count: {
        id: true
      },
      _sum: {
        pnl: true
      }
    });

    const strategies: StrategyMetrics[] = await Promise.all(
      strategiesStats.map(async (stat) => {
        const [openSignals, closeSignals, lastSignal, totalPnl] = await Promise.all([
          this.prisma.strategySignal.count({
            where: {
              strategyName: stat.strategyName,
              portfolioId: stat.portfolioId,
              signalType: 'OPEN'
            }
          }),
          this.prisma.strategySignal.count({
            where: {
              strategyName: stat.strategyName,
              portfolioId: stat.portfolioId,
              signalType: 'CLOSE'
            }
          }),
          this.prisma.strategySignal.findFirst({
            where: {
              strategyName: stat.strategyName,
              portfolioId: stat.portfolioId
            },
            orderBy: { timestamp: 'desc' },
            select: { timestamp: true }
          }),
          this.calculateStrategyPnL(stat.strategyName, stat.portfolioId)
        ]);

        const winRate = closeSignals > 0 ? 
          await this.calculateWinRate(stat.strategyName, stat.portfolioId) : 0;

        const avgPnlPerTrade = closeSignals > 0 ? totalPnl / closeSignals : 0;
        const [bestTrade, worstTrade] = await this.getBestWorstTrades(stat.strategyName, stat.portfolioId);

        return {
          strategy_name: stat.strategyName,
          portfolio_id: stat.portfolioId,
          total_signals: stat._count.id,
          open_signals: openSignals,
          close_signals: closeSignals,
          total_pnl: totalPnl,
          win_rate: winRate,
          avg_pnl_per_trade: avgPnlPerTrade,
          best_trade: bestTrade,
          worst_trade: worstTrade,
          active_positions: openSignals - closeSignals,
          last_signal_time: lastSignal?.timestamp.toISOString()
        };
      })
    );

    return {
      strategies,
      total: strategies.length
    };
  }

  // 获取策略性能分析
  async getStrategyPerformance(
    strategyName: string, 
    portfolioId: number | undefined, 
    timeframe: string,
    userId: number
  ): Promise<StrategyPerformance> {
    // 验证权限
    if (portfolioId && !await this.hasPortfolioAccess(userId, portfolioId)) {
      throw new ApiError('Access denied to portfolio', 403);
    }

    const dateRange = this.getDateRange(timeframe);
    const where: any = {
      strategyName,
      timestamp: {
        gte: dateRange.start,
        lte: dateRange.end
      }
    };

    if (portfolioId) {
      where.portfolioId = portfolioId;
    } else {
      const userPortfolios = await this.prisma.portfolio.findMany({
        where: { userId },
        select: { id: true }
      });
      where.portfolioId = { in: userPortfolios.map(p => p.id) };
    }

    // 计算各种性能指标
    const [
      totalTrades,
      profitableTrades,
      totalPnl,
      bestWorstTrades,
      monthlyPerformance,
      symbolPerformance
    ] = await Promise.all([
      this.prisma.strategySignal.count({
        where: { ...where, signalType: 'CLOSE' }
      }),
      this.prisma.strategySignal.count({
        where: { ...where, signalType: 'CLOSE', pnl: { gt: '0' } }
      }),
      this.calculateStrategyPnL(strategyName, portfolioId!, dateRange.start, dateRange.end),
      this.getBestWorstTrades(strategyName, portfolioId!, dateRange.start, dateRange.end),
      this.getMonthlyPerformance(strategyName, portfolioId!, dateRange.start, dateRange.end),
      this.getSymbolPerformance(strategyName, portfolioId!, dateRange.start, dateRange.end)
    ]);

    const lossTrades = totalTrades - profitableTrades;
    const winRate = totalTrades > 0 ? profitableTrades / totalTrades : 0;

    // 计算其他指标
    const grossProfit = await this.calculateGrossProfit(strategyName, portfolioId!, dateRange.start, dateRange.end);
    const grossLoss = await this.calculateGrossLoss(strategyName, portfolioId!, dateRange.start, dateRange.end);
    const profitFactor = grossLoss !== 0 ? grossProfit / Math.abs(grossLoss) : 0;

    return {
      strategy_name: strategyName,
      portfolio_id: portfolioId || 0,
      timeframe,
      total_trades: totalTrades,
      profitable_trades: profitableTrades,
      loss_trades: lossTrades,
      win_rate: winRate,
      total_pnl: totalPnl,
      gross_profit: grossProfit,
      gross_loss: grossLoss,
      profit_factor: profitFactor,
      max_consecutive_wins: await this.getMaxConsecutiveWins(strategyName, portfolioId!),
      max_consecutive_losses: await this.getMaxConsecutiveLosses(strategyName, portfolioId!),
      avg_trade_duration: undefined, // 需要额外计算
      sharpe_ratio: undefined, // 需要额外计算
      max_drawdown: await this.calculateMaxDrawdown(strategyName, portfolioId!),
      recovery_factor: undefined,
      trades_per_day: this.calculateTradesPerDay(totalTrades, dateRange.start, dateRange.end),
      best_trade: {
        pnl: bestWorstTrades[0],
        symbol: 'BTCUSDT', // 需要从数据库获取
        date: new Date().toISOString()
      },
      worst_trade: {
        pnl: bestWorstTrades[1],
        symbol: 'BTCUSDT',
        date: new Date().toISOString()
      },
      monthly_performance: monthlyPerformance,
      symbol_performance: symbolPerformance
    };
  }

  // 获取实时统计
  async getRealTimeStats(userId: number, portfolioId?: number): Promise<RealTimeStats> {
    const where: any = {};
    
    if (portfolioId) {
      if (!await this.hasPortfolioAccess(userId, portfolioId)) {
        throw new ApiError('Access denied to portfolio', 403);
      }
      where.portfolioId = portfolioId;
    } else {
      const userPortfolios = await this.prisma.portfolio.findMany({
        where: { userId },
        select: { id: true }
      });
      where.portfolioId = { in: userPortfolios.map(p => p.id) };
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);

    const [
      activeStrategies,
      signalsToday,
      signalsLastHour,
      totalPnlToday,
      activePositions,
      lastSignal,
      topStrategies
    ] = await Promise.all([
      this.prisma.strategySignal.groupBy({
        by: ['strategyName'],
        where
      }).then(result => result.length),
      
      this.prisma.strategySignal.count({
        where: {
          ...where,
          timestamp: { gte: today }
        }
      }),
      
      this.prisma.strategySignal.count({
        where: {
          ...where,
          timestamp: { gte: oneHourAgo }
        }
      }),
      
      this.prisma.strategySignal.aggregate({
        where: {
          ...where,
          timestamp: { gte: today },
          signalType: 'CLOSE'
        },
        _sum: { pnl: true }
      }).then(result => parseFloat(result._sum.pnl || '0')),
      
      this.getActivePositionsCount(where),
      
      this.prisma.strategySignal.findFirst({
        where,
        orderBy: { timestamp: 'desc' },
        select: { timestamp: true }
      }),
      
      this.getTopPerformingStrategies(where, today)
    ]);

    return {
      active_strategies: activeStrategies,
      signals_today: signalsToday,
      signals_last_hour: signalsLastHour,
      total_pnl_today: totalPnlToday,
      active_positions: activePositions,
      last_signal_time: lastSignal?.timestamp.toISOString(),
      top_performing_strategies: topStrategies
    };
  }

  // 检查用户是否有portfolio访问权限
  async hasPortfolioAccess(userId: number, portfolioId: number): Promise<boolean> {
    const portfolio = await this.prisma.portfolio.findFirst({
      where: {
        id: portfolioId,
        userId
      }
    });
    return !!portfolio;
  }

  // 异步处理信号（可以扩展为队列处理）
  private async processSignalAsync(signalId: number): Promise<void> {
    try {
      // 这里可以添加实际的处理逻辑，比如：
      // 1. 发送通知
      // 2. 更新相关统计
      // 3. 触发其他业务逻辑
      
      await this.prisma.strategySignal.update({
        where: { id: signalId },
        data: { processed: true }
      });
      
    } catch (error) {
      console.error('Error processing signal async:', error);
    }
  }

  // 创建或更新策略配置
  async createOrUpdateConfig(configData: StrategyConfigRequest, userId: number): Promise<StrategyConfig> {
    // 实现策略配置的创建和更新逻辑
    throw new Error('Method not implemented');
  }

  // 获取策略配置
  async getConfigs(userId: number, portfolioId?: number, strategyName?: string): Promise<StrategyConfig[]> {
    // 实现获取策略配置的逻辑
    throw new Error('Method not implemented');
  }

  // 删除策略配置
  async deleteConfig(configId: number, userId: number): Promise<boolean> {
    // 实现删除策略配置的逻辑
    throw new Error('Method not implemented');
  }

  // 验证webhook
  async validateWebhook(webhookUrl: string, webhookSecret: string, strategyName: string): Promise<WebhookValidation> {
    // 实现webhook验证逻辑
    throw new Error('Method not implemented');
  }

  // 重新处理信号
  async reprocessSignals(signalIds: number[], userId: number): Promise<any> {
    // 实现重新处理信号的逻辑
    throw new Error('Method not implemented');
  }

  // 私有辅助方法
  private async calculateStrategyPnL(strategyName: string, portfolioId: number, startDate?: Date, endDate?: Date): Promise<number> {
    const where: any = {
      strategyName,
      portfolioId,
      signalType: 'CLOSE'
    };

    if (startDate || endDate) {
      where.timestamp = {};
      if (startDate) where.timestamp.gte = startDate;
      if (endDate) where.timestamp.lte = endDate;
    }

    const result = await this.prisma.strategySignal.aggregate({
      where,
      _sum: { pnl: true }
    });

    return parseFloat(result._sum.pnl || '0');
  }

  private async calculateWinRate(strategyName: string, portfolioId: number): Promise<number> {
    const [total, profitable] = await Promise.all([
      this.prisma.strategySignal.count({
        where: { strategyName, portfolioId, signalType: 'CLOSE' }
      }),
      this.prisma.strategySignal.count({
        where: { strategyName, portfolioId, signalType: 'CLOSE', pnl: { gt: '0' } }
      })
    ]);

    return total > 0 ? profitable / total : 0;
  }

  private async getBestWorstTrades(strategyName: string, portfolioId: number, startDate?: Date, endDate?: Date): Promise<[number, number]> {
    const where: any = {
      strategyName,
      portfolioId,
      signalType: 'CLOSE'
    };

    if (startDate || endDate) {
      where.timestamp = {};
      if (startDate) where.timestamp.gte = startDate;
      if (endDate) where.timestamp.lte = endDate;
    }

    const [best, worst] = await Promise.all([
      this.prisma.strategySignal.findFirst({
        where,
        orderBy: { pnl: 'desc' },
        select: { pnl: true }
      }),
      this.prisma.strategySignal.findFirst({
        where,
        orderBy: { pnl: 'asc' },
        select: { pnl: true }
      })
    ]);

    return [
      parseFloat(best?.pnl || '0'),
      parseFloat(worst?.pnl || '0')
    ];
  }

  private getDateRange(timeframe: string): { start: Date; end: Date } {
    const end = new Date();
    const start = new Date();

    switch (timeframe) {
      case '1d':
        start.setDate(end.getDate() - 1);
        break;
      case '7d':
        start.setDate(end.getDate() - 7);
        break;
      case '30d':
        start.setDate(end.getDate() - 30);
        break;
      case '90d':
        start.setDate(end.getDate() - 90);
        break;
      case '1y':
        start.setFullYear(end.getFullYear() - 1);
        break;
      default:
        start.setDate(end.getDate() - 30);
    }

    return { start, end };
  }

  // 其他私有辅助方法的实现...
  private async calculateGrossProfit(strategyName: string, portfolioId: number, startDate?: Date, endDate?: Date): Promise<number> {
    // 实现计算毛利润的逻辑
    return 0;
  }

  private async calculateGrossLoss(strategyName: string, portfolioId: number, startDate?: Date, endDate?: Date): Promise<number> {
    // 实现计算毛损失的逻辑
    return 0;
  }

  private async getMaxConsecutiveWins(strategyName: string, portfolioId: number): Promise<number> {
    // 实现计算最大连续盈利的逻辑
    return 0;
  }

  private async getMaxConsecutiveLosses(strategyName: string, portfolioId: number): Promise<number> {
    // 实现计算最大连续亏损的逻辑
    return 0;
  }

  private async calculateMaxDrawdown(strategyName: string, portfolioId: number): Promise<number> {
    // 实现计算最大回撤的逻辑
    return 0;
  }

  private calculateTradesPerDay(totalTrades: number, startDate: Date, endDate: Date): number {
    const days = Math.ceil((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24));
    return days > 0 ? totalTrades / days : 0;
  }

  private async getMonthlyPerformance(strategyName: string, portfolioId: number, startDate: Date, endDate: Date): Promise<any[]> {
    // 实现获取月度表现的逻辑
    return [];
  }

  private async getSymbolPerformance(strategyName: string, portfolioId: number, startDate: Date, endDate: Date): Promise<any[]> {
    // 实现获取交易对表现的逻辑
    return [];
  }

  private async getActivePositionsCount(where: any): Promise<number> {
    // 实现计算活跃持仓数量的逻辑
    return 0;
  }

  private async getTopPerformingStrategies(where: any, today: Date): Promise<any[]> {
    // 实现获取今日表现最佳策略的逻辑
    return [];
  }
}