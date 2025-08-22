import { ExchangeAdapter, ExchangeCredentials, ExchangeConfig } from './types';
import { BinanceAdapter } from './BinanceAdapter';
// import { BybitAdapter } from './BybitAdapter';
// import { OKXAdapter } from './OKXAdapter';

// 交易所适配器工厂
export class ExchangeAdapterFactory {
  private static adapters: Map<string, typeof BinanceAdapter> = new Map([
    ['binance', BinanceAdapter],
    // ['bybit', BybitAdapter],
    // ['okx', OKXAdapter],
  ]);
  
  private static instances: Map<string, ExchangeAdapter> = new Map();
  
  // 创建适配器实例
  static async createAdapter(
    exchange: string,
    credentials: ExchangeCredentials,
    config?: Partial<ExchangeConfig>
  ): Promise<ExchangeAdapter> {
    const AdapterClass = this.adapters.get(exchange.toLowerCase());
    
    if (!AdapterClass) {
      throw new Error(`Unsupported exchange: ${exchange}`);
    }
    
    const instanceKey = `${exchange}_${credentials.apiKey}`;
    
    // 检查是否已有实例
    if (this.instances.has(instanceKey)) {
      const existing = this.instances.get(instanceKey)!;
      if (await existing.testConnection()) {
        return existing;
      } else {
        // 连接失效，清理实例
        existing.destroy();
        this.instances.delete(instanceKey);
      }
    }
    
    // 创建新实例
    const adapter = new AdapterClass(config);
    await adapter.initialize(credentials);
    
    // 缓存实例
    this.instances.set(instanceKey, adapter);
    
    return adapter;
  }
  
  // 获取已存在的适配器实例
  static getAdapter(exchange: string, apiKey: string): ExchangeAdapter | null {
    const instanceKey = `${exchange}_${apiKey}`;
    return this.instances.get(instanceKey) || null;
  }
  
  // 销毁适配器实例
  static destroyAdapter(exchange: string, apiKey: string): void {
    const instanceKey = `${exchange}_${apiKey}`;
    const adapter = this.instances.get(instanceKey);
    
    if (adapter) {
      adapter.destroy();
      this.instances.delete(instanceKey);
    }
  }
  
  // 销毁所有实例
  static destroyAll(): void {
    for (const [key, adapter] of this.instances) {
      adapter.destroy();
    }
    this.instances.clear();
  }
  
  // 获取支持的交易所列表
  static getSupportedExchanges(): string[] {
    return Array.from(this.adapters.keys());
  }
  
  // 注册新的适配器
  static registerAdapter(exchange: string, adapterClass: any): void {
    this.adapters.set(exchange.toLowerCase(), adapterClass);
  }
  
  // 检查交易所是否支持
  static isSupported(exchange: string): boolean {
    return this.adapters.has(exchange.toLowerCase());
  }
  
  // 批量创建适配器
  static async createMultipleAdapters(
    configs: Array<{
      exchange: string;
      credentials: ExchangeCredentials;
      config?: Partial<ExchangeConfig>;
    }>
  ): Promise<ExchangeAdapter[]> {
    const adapters: ExchangeAdapter[] = [];
    
    for (const { exchange, credentials, config } of configs) {
      try {
        const adapter = await this.createAdapter(exchange, credentials, config);
        adapters.push(adapter);
      } catch (error) {
        console.error(`Failed to create adapter for ${exchange}:`, error);
        // 可以选择抛出错误或继续处理其他适配器
      }
    }
    
    return adapters;
  }
  
  // 测试所有适配器连接
  static async testAllConnections(): Promise<Map<string, boolean>> {
    const results = new Map<string, boolean>();
    
    for (const [key, adapter] of this.instances) {
      try {
        const isConnected = await adapter.testConnection();
        results.set(key, isConnected);
      } catch (error) {
        results.set(key, false);
        console.error(`Connection test failed for ${key}:`, error);
      }
    }
    
    return results;
  }
}

// 导出单例工厂实例
export const exchangeFactory = ExchangeAdapterFactory;