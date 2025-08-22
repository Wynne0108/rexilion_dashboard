import ccxt from 'ccxt';
import WebSocket from 'ws';
import { BaseExchangeAdapter } from './BaseAdapter';
import {
  ExchangeCredentials,
  ExchangeConfig,
  Trade,
  Balance,
  Position,
  Ticker,
  OrderBook,
  SyncOptions,
  ExchangeError,
  AuthenticationError
} from './types';

export class BinanceAdapter extends BaseExchangeAdapter {
  readonly name = 'Binance';
  readonly id = 'binance';
  
  private exchange?: ccxt.binance;
  private ws?: WebSocket;
  private subscriptions: Map<string, Function[]> = new Map();
  
  constructor(config?: Partial<ExchangeConfig>) {
    const defaultConfig: ExchangeConfig = {
      id: 'binance',
      name: 'Binance',
      rateLimit: 10, // 每秒10个请求
      timeout: 10000,
      retry: {
        attempts: 3,
        delay: 1000
      },
      websocket: {
        url: 'wss://stream.binance.com:9443/ws',
        maxReconnectAttempts: 5,
        reconnectDelay: 5000
      },
      ...config
    };
    
    super(defaultConfig);
  }
  
  protected async setupConnection(): Promise<void> {
    if (!this.credentials) {
      throw new Error('Credentials not provided');
    }
    
    this.exchange = new ccxt.binance({
      apiKey: this.credentials.apiKey,
      secret: this.credentials.apiSecret,
      sandbox: this.credentials.testnet || false,
      timeout: this.config.timeout,
      rateLimit: 1000 / this.config.rateLimit,
      enableRateLimit: true,
      options: {
        defaultType: 'spot', // 默认现货交易
      }
    });
    
    // 设置代理（如果需要）
    if (process.env.PROXY_URL) {
      this.exchange.proxy = process.env.PROXY_URL;
    }
  }
  
  protected async validateCredentials(): Promise<void> {
    if (!this.exchange) {
      throw new ExchangeError('Exchange not initialized', 'NOT_INITIALIZED', this.id);
    }
    
    try {
      await this.exchange.fetchBalance();
    } catch (error: any) {
      if (error.message?.includes('Invalid API-key')) {
        throw new AuthenticationError(this.id, 'Invalid API key');
      }
      if (error.message?.includes('Signature for this request')) {
        throw new AuthenticationError(this.id, 'Invalid API secret');
      }
      throw this.handleError(error);
    }
  }
  
  async getTrades(options: SyncOptions = {}): Promise<Trade[]> {
    return this.withRetry(async () => {
      if (!this.exchange) throw new ExchangeError('Exchange not initialized');
      
      const symbol = options.symbol;
      const since = options.since?.getTime();
      const limit = options.limit || 1000;
      
      let trades: any[];
      
      if (symbol) {
        trades = await this.exchange.fetchMyTrades(symbol, since, limit);
      } else {
        // 获取所有交易对的交易记录
        const markets = await this.exchange.loadMarkets();
        trades = [];
        
        for (const marketSymbol of Object.keys(markets)) {
          try {
            const symbolTrades = await this.exchange.fetchMyTrades(marketSymbol, since, limit);
            trades.push(...symbolTrades);
          } catch (error) {
            // 某些交易对可能没有权限访问，忽略错误
            console.warn(`Failed to fetch trades for ${marketSymbol}:`, error);
          }
        }
      }
      
      return trades.map(trade => this.standardizeTrade(trade));
    }, 'getTrades');
  }
  
  async getTradeHistory(symbol?: string, since?: Date): Promise<Trade[]> {
    return this.getTrades({ symbol, since });
  }
  
  async getBalance(): Promise<Balance[]> {
    return this.withRetry(async () => {
      if (!this.exchange) throw new ExchangeError('Exchange not initialized');
      
      const balance = await this.exchange.fetchBalance();
      const balances: Balance[] = [];
      
      for (const [asset, balanceInfo] of Object.entries(balance)) {
        if (asset === 'info' || asset === 'free' || asset === 'used' || asset === 'total') {
          continue;
        }
        
        const assetBalance = balanceInfo as any;
        if (assetBalance.total > 0) {
          balances.push(this.standardizeBalance({
            asset,
            free: assetBalance.free,
            locked: assetBalance.used,
            total: assetBalance.total
          }));
        }
      }
      
      return balances;
    }, 'getBalance');
  }
  
  async getPositions(): Promise<Position[]> {
    return this.withRetry(async () => {
      if (!this.exchange) throw new ExchangeError('Exchange not initialized');
      
      // Binance现货交易没有持仓概念，返回空数组
      // 如果是期货交易，需要切换到期货API
      try {
        const positions = await this.exchange.fetchPositions();
        return positions
          .filter((pos: any) => Math.abs(pos.contracts) > 0)
          .map((pos: any) => this.standardizePosition(pos));
      } catch (error) {
        // 现货交易不支持持仓查询
        return [];
      }
    }, 'getPositions');
  }
  
  async getTicker(symbol: string): Promise<Ticker> {
    return this.withRetry(async () => {
      if (!this.exchange) throw new ExchangeError('Exchange not initialized');
      
      const ticker = await this.exchange.fetchTicker(symbol);
      return this.standardizeTicker(ticker);
    }, 'getTicker');
  }
  
  async getTickers(symbols?: string[]): Promise<Ticker[]> {
    return this.withRetry(async () => {
      if (!this.exchange) throw new ExchangeError('Exchange not initialized');
      
      const tickers = await this.exchange.fetchTickers(symbols);
      return Object.values(tickers).map(ticker => this.standardizeTicker(ticker));
    }, 'getTickers');
  }
  
  async getOrderBook(symbol: string): Promise<OrderBook> {
    return this.withRetry(async () => {
      if (!this.exchange) throw new ExchangeError('Exchange not initialized');
      
      const orderBook = await this.exchange.fetchOrderBook(symbol);
      return {
        symbol: this.standardizeSymbol(symbol),
        bids: orderBook.bids.slice(0, 20), // 取前20档
        asks: orderBook.asks.slice(0, 20),
        timestamp: new Date(orderBook.timestamp || Date.now())
      };
    }, 'getOrderBook');
  }
  
  async getExchangeInfo(): Promise<any> {
    return this.withRetry(async () => {
      if (!this.exchange) throw new ExchangeError('Exchange not initialized');
      
      return await this.exchange.loadMarkets();
    }, 'getExchangeInfo');
  }
  
  async getSymbols(): Promise<string[]> {
    return this.withRetry(async () => {
      if (!this.exchange) throw new ExchangeError('Exchange not initialized');
      
      const markets = await this.exchange.loadMarkets();
      return Object.keys(markets).map(symbol => this.standardizeSymbol(symbol));
    }, 'getSymbols');
  }
  
  // WebSocket 订阅实现
  subscribeToTrades(callback: (trade: Trade) => void): void {
    this.subscribeToStream('trade', callback);
  }
  
  subscribeToPositions(callback: (position: Position) => void): void {
    // Binance现货不支持持仓推送
    console.warn('Position updates not supported for Binance spot trading');
  }
  
  subscribeTo24hrTicker(callback: (ticker: Ticker) => void): void {
    this.subscribeToStream('ticker', callback);
  }
  
  private subscribeToStream(type: string, callback: Function): void {
    if (!this.subscriptions.has(type)) {
      this.subscriptions.set(type, []);
    }
    
    this.subscriptions.get(type)!.push(callback);
    
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      this.connectWebSocket();
    }
  }
  
  private connectWebSocket(): void {
    if (this.ws) {
      this.ws.close();
    }
    
    this.ws = new WebSocket(this.config.websocket.url);
    
    this.ws.on('open', () => {
      console.log(`${this.name} WebSocket connected`);
      this.emit('websocket_connected');
      
      // 订阅全市场ticker
      if (this.subscriptions.has('ticker')) {
        this.ws!.send(JSON.stringify({
          method: 'SUBSCRIBE',
          params: ['!ticker@arr'],
          id: 1
        }));
      }
    });
    
    this.ws.on('message', (data: WebSocket.Data) => {
      try {
        const message = JSON.parse(data.toString());
        this.handleWebSocketMessage(message);
      } catch (error) {
        console.error('Failed to parse WebSocket message:', error);
      }
    });
    
    this.ws.on('error', (error: Error) => {
      console.error(`${this.name} WebSocket error:`, error);
      this.emit('websocket_error', error);
    });
    
    this.ws.on('close', () => {
      console.log(`${this.name} WebSocket disconnected`);
      this.emit('websocket_disconnected');
      
      // 重连逻辑
      setTimeout(() => {
        if (this.subscriptions.size > 0) {
          this.connectWebSocket();
        }
      }, this.config.websocket.reconnectDelay);
    });
  }
  
  private handleWebSocketMessage(message: any): void {
    if (message.stream?.includes('ticker')) {
      const callbacks = this.subscriptions.get('ticker') || [];
      callbacks.forEach(callback => {
        try {
          const ticker = this.standardizeTicker(message.data);
          callback(ticker);
        } catch (error) {
          console.error('Error processing ticker data:', error);
        }
      });
    }
    
    // 处理其他类型的消息...
  }
  
  unsubscribe(): void {
    if (this.ws) {
      this.ws.close();
      this.ws = undefined;
    }
    this.subscriptions.clear();
  }
  
  // 重写标准化方法以适配Binance格式
  protected standardizeTrade(rawTrade: any): Trade {
    return {
      id: rawTrade.id?.toString() || '',
      symbol: this.standardizeSymbol(rawTrade.symbol),
      side: rawTrade.side.toLowerCase() as 'buy' | 'sell',
      quantity: parseFloat(rawTrade.amount),
      price: parseFloat(rawTrade.price),
      fee: parseFloat(rawTrade.fee?.cost || 0),
      feeAsset: rawTrade.fee?.currency || '',
      timestamp: new Date(rawTrade.timestamp),
      orderId: rawTrade.order?.toString(),
      metadata: {
        isBuyer: rawTrade.info?.isBuyer,
        isMaker: rawTrade.info?.isMaker,
        commissionAsset: rawTrade.info?.commissionAsset
      }
    };
  }
}