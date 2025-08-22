import { EventEmitter } from 'events';
import { 
  ExchangeAdapter, 
  ExchangeCredentials, 
  ExchangeConfig,
  ExchangeError,
  RateLimitError,
  AuthenticationError,
  Trade,
  Balance,
  Position,
  Ticker,
  OrderBook,
  SyncOptions
} from './types';

export abstract class BaseExchangeAdapter extends EventEmitter implements ExchangeAdapter {
  abstract readonly name: string;
  abstract readonly id: string;
  
  protected credentials?: ExchangeCredentials;
  protected isInitialized = false;
  protected rateLimiter: Map<string, number> = new Map();
  
  constructor(protected config: ExchangeConfig) {
    super();
  }
  
  async initialize(credentials: ExchangeCredentials): Promise<void> {
    this.credentials = credentials;
    await this.setupConnection();
    this.isInitialized = true;
    this.emit('initialized');
  }
  
  protected abstract setupConnection(): Promise<void>;
  
  async testConnection(): Promise<boolean> {
    if (!this.isInitialized) {
      throw new ExchangeError('Adapter not initialized', 'NOT_INITIALIZED', this.id);
    }
    
    try {
      await this.validateCredentials();
      return true;
    } catch (error) {
      return false;
    }
  }
  
  protected abstract validateCredentials(): Promise<void>;
  
  // 抽象方法 - 子类必须实现
  abstract getTrades(options?: SyncOptions): Promise<Trade[]>;
  abstract getTradeHistory(symbol?: string, since?: Date): Promise<Trade[]>;
  abstract getBalance(): Promise<Balance[]>;
  abstract getPositions(): Promise<Position[]>;
  abstract getTicker(symbol: string): Promise<Ticker>;
  abstract getTickers(symbols?: string[]): Promise<Ticker[]>;
  abstract getOrderBook(symbol: string): Promise<OrderBook>;
  abstract getExchangeInfo(): Promise<any>;
  abstract getSymbols(): Promise<string[]>;
  
  // WebSocket 方法
  abstract subscribeToTrades(callback: (trade: Trade) => void): void;
  abstract subscribeToPositions(callback: (position: Position) => void): void;
  abstract subscribeTo24hrTicker(callback: (ticker: Ticker) => void): void;
  abstract unsubscribe(): void;
  
  // 通用错误处理
  handleError(error: any): Error {
    if (error.message?.includes('rate limit')) {
      return new RateLimitError(this.id, this.extractRetryAfter(error));
    }
    
    if (error.message?.includes('authentication') || 
        error.message?.includes('invalid api') ||
        error.message?.includes('unauthorized')) {
      return new AuthenticationError(this.id, error.message);
    }
    
    return new ExchangeError(
      error.message || 'Unknown exchange error',
      error.code,
      this.id,
      error
    );
  }
  
  protected extractRetryAfter(error: any): number | undefined {
    // 尝试从错误中提取重试时间
    const retryAfterMatch = error.message?.match(/retry after (\d+)/i);
    return retryAfterMatch ? parseInt(retryAfterMatch[1]) : undefined;
  }
  
  // 频率限制检查
  protected async checkRateLimit(endpoint: string): Promise<void> {
    const now = Date.now();
    const lastCall = this.rateLimiter.get(endpoint) || 0;
    const minInterval = 1000 / this.config.rateLimit; // 毫秒
    
    if (now - lastCall < minInterval) {
      const waitTime = minInterval - (now - lastCall);
      await this.sleep(waitTime);
    }
    
    this.rateLimiter.set(endpoint, Date.now());
  }
  
  protected sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
  
  // 重试机制
  protected async withRetry<T>(
    operation: () => Promise<T>,
    endpoint: string = 'default'
  ): Promise<T> {
    let lastError: Error;
    
    for (let attempt = 1; attempt <= this.config.retry.attempts; attempt++) {
      try {
        await this.checkRateLimit(endpoint);
        return await operation();
      } catch (error) {
        lastError = this.handleError(error);
        
        if (attempt === this.config.retry.attempts) {
          throw lastError;
        }
        
        // 如果是频率限制错误，等待更长时间
        const delay = lastError instanceof RateLimitError
          ? (lastError.retryAfter || this.config.retry.delay) * 1000
          : this.config.retry.delay * attempt;
          
        await this.sleep(delay);
        
        this.emit('retry', {
          attempt,
          endpoint,
          error: lastError,
          nextDelay: delay
        });
      }
    }
    
    throw lastError!;
  }
  
  // 标准化交易数据
  protected standardizeTrade(rawTrade: any): Trade {
    return {
      id: rawTrade.id?.toString() || '',
      symbol: this.standardizeSymbol(rawTrade.symbol),
      side: rawTrade.side.toLowerCase() as 'buy' | 'sell',
      quantity: parseFloat(rawTrade.quantity || rawTrade.amount || rawTrade.qty),
      price: parseFloat(rawTrade.price),
      fee: parseFloat(rawTrade.fee || rawTrade.commission || 0),
      feeAsset: rawTrade.feeAsset || rawTrade.commissionAsset || '',
      timestamp: new Date(rawTrade.timestamp || rawTrade.time),
      orderId: rawTrade.orderId?.toString(),
      metadata: this.extractMetadata(rawTrade)
    };
  }
  
  // 标准化余额数据
  protected standardizeBalance(rawBalance: any): Balance {
    const free = parseFloat(rawBalance.free || rawBalance.available || 0);
    const locked = parseFloat(rawBalance.locked || rawBalance.reserved || 0);
    
    return {
      asset: rawBalance.asset || rawBalance.currency,
      free,
      locked,
      total: free + locked
    };
  }
  
  // 标准化持仓数据
  protected standardizePosition(rawPosition: any): Position {
    return {
      symbol: this.standardizeSymbol(rawPosition.symbol),
      side: rawPosition.side?.toLowerCase() as 'long' | 'short',
      size: Math.abs(parseFloat(rawPosition.size || rawPosition.contracts)),
      contracts: parseFloat(rawPosition.contracts || rawPosition.size),
      contractSize: parseFloat(rawPosition.contractSize || 1),
      entryPrice: parseFloat(rawPosition.entryPrice || rawPosition.avgPrice),
      markPrice: parseFloat(rawPosition.markPrice || rawPosition.currentPrice),
      percentage: parseFloat(rawPosition.percentage || 0),
      unrealizedPnl: parseFloat(rawPosition.unrealizedPnl || 0),
      realizedPnl: parseFloat(rawPosition.realizedPnl || 0),
      timestamp: new Date(rawPosition.timestamp || Date.now())
    };
  }
  
  // 标准化ticker数据
  protected standardizeTicker(rawTicker: any): Ticker {
    return {
      symbol: this.standardizeSymbol(rawTicker.symbol),
      last: parseFloat(rawTicker.last || rawTicker.close),
      bid: parseFloat(rawTicker.bid),
      ask: parseFloat(rawTicker.ask),
      high: parseFloat(rawTicker.high),
      low: parseFloat(rawTicker.low),
      volume: parseFloat(rawTicker.volume),
      change: parseFloat(rawTicker.change || 0),
      percentage: parseFloat(rawTicker.percentage || 0),
      timestamp: new Date(rawTicker.timestamp || Date.now())
    };
  }
  
  // 标准化symbol格式 (统一为 BTCUSDT 格式)
  protected standardizeSymbol(symbol: string): string {
    return symbol.replace(/[^A-Z0-9]/g, '').toUpperCase();
  }
  
  // 提取元数据
  protected extractMetadata(rawData: any): Record<string, any> {
    const metadata: Record<string, any> = {};
    
    // 提取额外的有用信息
    if (rawData.clientOrderId) metadata.clientOrderId = rawData.clientOrderId;
    if (rawData.isBuyer !== undefined) metadata.isBuyer = rawData.isBuyer;
    if (rawData.isMaker !== undefined) metadata.isMaker = rawData.isMaker;
    if (rawData.tradeType) metadata.tradeType = rawData.tradeType;
    
    return Object.keys(metadata).length > 0 ? metadata : undefined;
  }
  
  // 清理资源
  destroy(): void {
    this.unsubscribe();
    this.removeAllListeners();
    this.isInitialized = false;
  }
}