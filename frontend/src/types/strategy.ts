// 策略相关类型定义

export interface StrategySignal {
  id: number;
  portfolio_id: number;
  portfolio_name: string;
  strategy_name: string;
  symbol: string;
  signal_type: 'open' | 'close';
  side: 'buy' | 'sell' | 'long' | 'short';
  quantity?: number;
  price?: number;
  pnl?: number;
  metadata?: Record<string, any>;
  timestamp: string;
  processed: boolean;
  created_at: string;
}

export interface StrategySignalQuery {
  portfolio_id?: number;
  strategy_name?: string;
  symbol?: string;
  signal_type?: 'open' | 'close';
  side?: 'buy' | 'sell' | 'long' | 'short';
  start_date?: string;
  end_date?: string;
  limit?: number;
  offset?: number;
}

export interface StrategyMetrics {
  strategy_name: string;
  portfolio_id: number;
  total_signals: number;
  open_signals: number;
  close_signals: number;
  total_pnl: number;
  win_rate: number;
  avg_pnl_per_trade: number;
  best_trade: number;
  worst_trade: number;
  active_positions: number;
  last_signal_time?: string;
}

export interface StrategyPerformance {
  strategy_name: string;
  portfolio_id: number;
  timeframe: string;
  total_trades: number;
  profitable_trades: number;
  loss_trades: number;
  win_rate: number;
  total_pnl: number;
  gross_profit: number;
  gross_loss: number;
  profit_factor: number;
  max_consecutive_wins: number;
  max_consecutive_losses: number;
  avg_trade_duration?: number;
  sharpe_ratio?: number;
  max_drawdown: number;
  recovery_factor?: number;
  trades_per_day: number;
  best_trade: {
    pnl: number;
    symbol: string;
    date: string;
  };
  worst_trade: {
    pnl: number;
    symbol: string;
    date: string;
  };
  monthly_performance: Array<{
    month: string;
    pnl: number;
    trades: number;
    win_rate: number;
  }>;
  symbol_performance: Array<{
    symbol: string;
    trades: number;
    pnl: number;
    win_rate: number;
  }>;
}

export interface RealTimeStats {
  active_strategies: number;
  signals_today: number;
  signals_last_hour: number;
  total_pnl_today: number;
  active_positions: number;
  last_signal_time?: string;
  top_performing_strategies: Array<{
    strategy_name: string;
    pnl_today: number;
    signals_today: number;
  }>;
}

export interface StrategyConfig {
  id?: number;
  portfolio_id: number;
  strategy_name: string;
  description?: string;
  is_active: boolean;
  webhook_url?: string;
  webhook_secret?: string;
  settings: Record<string, any>;
  created_at?: string;
  updated_at?: string;
}

export interface StrategyAlert {
  id?: number;
  portfolio_id: number;
  strategy_name: string;
  alert_type: 'pnl_threshold' | 'drawdown_limit' | 'position_limit' | 'signal_frequency';
  condition: 'greater_than' | 'less_than' | 'equals';
  threshold_value: number;
  is_active: boolean;
  notification_methods: ('email' | 'webhook' | 'sms')[];
  webhook_url?: string;
  created_at?: string;
  updated_at?: string;
}

// WebSocket 实时更新
export interface StrategyRealtimeUpdate {
  type: 'signal' | 'performance' | 'alert';
  data: StrategySignal | StrategyMetrics | StrategyAlert;
  timestamp: string;
}