// 交易所适配器接口和类型定义

export interface Trade {
  id: string;
  symbol: string;
  side: 'buy' | 'sell';
  quantity: number;
  price: number;
  fee: number;
  feeAsset: string;
  timestamp: Date;
  orderId?: string;
  metadata?: Record<string, any>;
}

export interface Balance {
  asset: string;
  free: number;
  locked: number;
  total: number;
}

export interface Position {
  symbol: string;
  side: 'long' | 'short';
  size: number;
  contracts: number;
  contractSize: number;
  entryPrice: number;
  markPrice: number;
  percentage: number;
  unrealizedPnl: number;
  realizedPnl?: number;
  timestamp: Date;
}

export interface OrderBook {
  symbol: string;
  bids: [number, number][]; // [price, quantity]
  asks: [number, number][];
  timestamp: Date;
}

export interface Ticker {
  symbol: string;
  last: number;
  bid: number;
  ask: number;
  high: number;
  low: number;
  volume: number;
  change: number;
  percentage: number;
  timestamp: Date;
}

export interface ExchangeCredentials {
  apiKey: string;
  apiSecret: string;
  passphrase?: string; // OKX需要
  testnet?: boolean;
}

export interface SyncOptions {
  symbol?: string;
  since?: Date;
  limit?: number;
}

// 交易所适配器基础接口
export interface ExchangeAdapter {
  // 基础信息
  readonly name: string;
  readonly id: string;
  
  // 初始化
  initialize(credentials: ExchangeCredentials): Promise<void>;
  
  // 认证测试
  testConnection(): Promise<boolean>;
  
  // 交易相关
  getTrades(options?: SyncOptions): Promise<Trade[]>;
  getTradeHistory(symbol?: string, since?: Date): Promise<Trade[]>;
  
  // 余额相关
  getBalance(): Promise<Balance[]>;
  
  // 持仓相关（期货）
  getPositions(): Promise<Position[]>;
  
  // 市场数据
  getTicker(symbol: string): Promise<Ticker>;
  getTickers(symbols?: string[]): Promise<Ticker[]>;
  getOrderBook(symbol: string): Promise<OrderBook>;
  
  // WebSocket订阅
  subscribeToTrades(callback: (trade: Trade) => void): void;
  subscribeToPositions(callback: (position: Position) => void): void;
  subscribeTo24hrTicker(callback: (ticker: Ticker) => void): void;
  
  // 取消订阅
  unsubscribe(): void;
  
  // 工具方法
  getExchangeInfo(): Promise<any>;
  getSymbols(): Promise<string[]>;
  
  // 错误处理
  handleError(error: any): Error;
}

// 标准化的错误类型
export class ExchangeError extends Error {
  constructor(
    message: string,
    public code?: string,
    public exchange?: string,
    public originalError?: any
  ) {
    super(message);
    this.name = 'ExchangeError';
  }
}

export class RateLimitError extends ExchangeError {
  constructor(exchange: string, retryAfter?: number) {
    super(`Rate limit exceeded for ${exchange}`, 'RATE_LIMIT', exchange);
    this.retryAfter = retryAfter;
  }
  
  retryAfter?: number;
}

export class AuthenticationError extends ExchangeError {
  constructor(exchange: string, message: string = 'Authentication failed') {
    super(message, 'AUTH_ERROR', exchange);
  }
}

export class InsufficientFundsError extends ExchangeError {
  constructor(exchange: string, symbol: string) {
    super(`Insufficient funds for ${symbol} on ${exchange}`, 'INSUFFICIENT_FUNDS', exchange);
  }
}

// 交易所配置接口
export interface ExchangeConfig {
  id: string;
  name: string;
  rateLimit: number; // 每秒请求限制
  timeout: number; // 超时时间（毫秒）
  retry: {
    attempts: number;
    delay: number; // 重试延迟（毫秒）
  };
  websocket: {
    url: string;
    maxReconnectAttempts: number;
    reconnectDelay: number;
  };
}