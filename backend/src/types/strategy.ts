// 策略回调API相关类型定义

export interface StrategySignalRequest {
  portfolio_id: number;
  strategy_name: string;
  symbol: string;
  signal_type: 'open' | 'close';
  side: 'buy' | 'sell' | 'long' | 'short';
  quantity?: number;
  price?: number;
  pnl?: number;
  metadata?: Record<string, any>;
  timestamp?: string; // ISO string
}

export interface StrategySignalResponse {
  success: boolean;
  signal_id?: number;
  message?: string;
  errors?: string[];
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

export interface StrategySignalListResponse {
  signals: StrategySignalItem[];
  total: number;
  page: number;
  limit: number;
  has_more: boolean;
}

export interface StrategySignalItem {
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

export interface StrategyListResponse {
  strategies: StrategyMetrics[];
  total: number;
}

// 策略配置相关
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

export interface StrategyConfigRequest {
  portfolio_id: number;
  strategy_name: string;
  description?: string;
  is_active?: boolean;
  webhook_url?: string;
  webhook_secret?: string;
  settings?: Record<string, any>;
}

// 策略性能分析
export interface StrategyPerformance {
  strategy_name: string;
  portfolio_id: number;
  timeframe: string; // 1d, 7d, 30d, 90d, 1y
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
  avg_trade_duration?: number; // 毫秒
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

// Webhook验证
export interface WebhookValidation {
  is_valid: boolean;
  strategy_name?: string;
  error_message?: string;
}

// 批量信号处理
export interface BatchSignalRequest {
  signals: StrategySignalRequest[];
  batch_id?: string;
}

export interface BatchSignalResponse {
  batch_id: string;
  total_signals: number;
  successful: number;
  failed: number;
  results: Array<{
    index: number;
    success: boolean;
    signal_id?: number;
    error?: string;
  }>;
}

// 实时信号统计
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

// 策略警报配置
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

export interface AlertTrigger {
  alert_id: number;
  strategy_name: string;
  alert_type: string;
  current_value: number;
  threshold_value: number;
  message: string;
  triggered_at: string;
  acknowledged?: boolean;
}