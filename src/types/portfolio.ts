// 投资组合相关类型定义

export interface Portfolio {
  id: number;
  name: string;
  description?: string;
  color?: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  // 统计数据
  total_trades?: number;
  total_pnl?: number;
  win_rate?: number;
  current_value?: number;
}

export interface PortfolioRequest {
  name: string;
  description?: string;
  color?: string;
  is_active?: boolean;
}

export interface PortfolioStats {
  portfolio_id: number;
  portfolio_name: string;
  total_trades: number;
  total_pnl: number;
  total_fees: number;
  win_rate: number;
  profit_factor: number;
  sharpe_ratio?: number;
  max_drawdown: number;
  current_positions: number;
  last_trade_time?: string;
}

export interface PortfolioComparison {
  portfolios: Array<{
    id: number;
    name: string;
    color: string;
    performance: {
      total_pnl: number;
      percentage_return: number;
      win_rate: number;
      sharpe_ratio?: number;
      max_drawdown: number;
    };
    monthly_returns: Array<{
      month: string;
      return: number;
      percentage: number;
    }>;
  }>;
  timeframe: string;
}