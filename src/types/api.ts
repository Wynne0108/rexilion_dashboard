// API相关类型定义

export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  message?: string;
  errors?: string[];
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  has_more: boolean;
}

export interface ApiError {
  message: string;
  code?: string;
  status?: number;
  details?: any;
}

// 认证相关
export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  username: string;
  email: string;
  password: string;
}

export interface AuthResponse {
  user: User;
  token: string;
  refresh_token: string;
  expires_in: number;
}

export interface User {
  id: number;
  username: string;
  email: string;
  created_at: string;
  updated_at: string;
}

// 时间范围
export interface TimeRange {
  start: Date;
  end: Date;
  preset?: '1M' | '3M' | '1Y' | 'custom';
}

// 交易所账户
export interface ExchangeAccount {
  id: number;
  exchange: 'binance' | 'bybit' | 'okx';
  account_name: string;
  is_active: boolean;
  created_at: string;
  last_sync?: string;
}

export interface ExchangeAccountRequest {
  exchange: 'binance' | 'bybit' | 'okx';
  account_name: string;
  api_key: string;
  api_secret: string;
  passphrase?: string; // OKX需要
  testnet?: boolean;
}