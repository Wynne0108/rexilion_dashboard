// PnL相关类型定义

export interface Trade {
  id: number;
  portfolio_id: number;
  portfolio_name: string;
  exchange_account_id: number;
  exchange: 'binance' | 'bybit' | 'okx';
  account_name: string;
  symbol: string;
  side: 'buy' | 'sell';
  quantity: number;
  price: number;
  fee: number;
  fee_asset: string;
  trade_time: string;
  pnl?: number;
  percentage?: number;
  metadata?: Record<string, any>;
  created_at: string;
}

export interface TradeQuery {
  portfolio_id?: number;
  exchange?: 'binance' | 'bybit' | 'okx';
  symbol?: string;
  side?: 'buy' | 'sell';
  start_date?: string;
  end_date?: string;
  limit?: number;
  offset?: number;
}

export interface PnLSummary {
  total_pnl: number;
  total_fees: number;
  net_pnl: number;
  win_rate: number;
  profit_factor: number;
  sharpe_ratio?: number;
  max_drawdown: number;
  total_trades: number;
  profitable_trades: number;
  avg_win: number;
  avg_loss: number;
  best_trade: number;
  worst_trade: number;
  largest_win_streak: number;
  largest_loss_streak: number;
  daily_returns: Array<{
    date: string;
    pnl: number;
    cumulative_pnl: number;
    trades: number;
  }>;
}

export interface PerformanceCard {
  title: string;
  value: string | number;
  change?: number;
  changeType?: 'positive' | 'negative' | 'neutral';
  icon?: string;
  format?: 'currency' | 'percentage' | 'number';
  description?: string;
}

export interface PnLMetrics {
  total_pnl: PerformanceCard;
  win_rate: PerformanceCard;
  max_drawdown: PerformanceCard;
  sharpe_ratio: PerformanceCard;
  profit_factor: PerformanceCard;
  total_trades: PerformanceCard;
  avg_trade: PerformanceCard;
  best_trade: PerformanceCard;
}

export interface SymbolPerformance {
  symbol: string;
  trades: number;
  pnl: number;
  percentage: number;
  win_rate: number;
  avg_trade_size: number;
  volume: number;
}

export interface ExchangePerformance {
  exchange: 'binance' | 'bybit' | 'okx';
  account_name: string;
  trades: number;
  pnl: number;
  percentage: number;
  win_rate: number;
  fees: number;
  volume: number;
}

export interface MonthlyPerformance {
  month: string;
  pnl: number;
  trades: number;
  win_rate: number;
  best_day: {
    date: string;
    pnl: number;
  };
  worst_day: {
    date: string;
    pnl: number;
  };
}

// 实时数据更新
export interface RealtimePnLUpdate {
  portfolio_id: number;
  total_pnl: number;
  daily_pnl: number;
  unrealized_pnl?: number;
  last_trade?: {
    symbol: string;
    side: 'buy' | 'sell';
    pnl: number;
    time: string;
  };
  updated_at: string;
}