# Rexilion Trading Dashboard - 技术架构文档

## 项目概述
一个完整的加密货币交易监控和分析系统，包含前端Dashboard和后端API服务。

## 整体架构

```
┌─────────────────────────────────────────┐
│             前端 (React + MVVM)         │
├─────────────────────────────────────────┤
│                REST API                 │
├─────────────────────────────────────────┤
│            后端 (Node.js + MVC)         │
├─────────────────────────────────────────┤
│               数据库 (PostgreSQL)        │
├─────────────────────────────────────────┤
│          外部服务 (交易所API)            │
└─────────────────────────────────────────┘
```

## 技术栈

### 前端
- **框架**: React 18 + TypeScript
- **状态管理**: Zustand (MVVM模式)
- **UI组件**: Tailwind CSS + Lucide Icons
- **HTTP客户端**: Axios
- **构建工具**: Vite

### 后端
- **运行时**: Node.js + TypeScript
- **框架**: Express.js (MVC架构)
- **数据库**: PostgreSQL + Prisma ORM
- **身份验证**: JWT
- **任务队列**: Bull Queue (Redis)
- **日志**: Winston
- **文档**: Swagger/OpenAPI

### 基础设施
- **缓存**: Redis
- **消息队列**: Redis + Bull
- **监控**: 待定
- **部署**: Docker + Docker Compose

## 后端架构 (MVC模式)

### 目录结构
```
backend/
├── src/
│   ├── controllers/          # 控制器层
│   │   ├── authController.ts
│   │   ├── portfolioController.ts
│   │   ├── pnlController.ts
│   │   └── strategiesController.ts
│   ├── models/              # 数据模型层
│   │   ├── User.ts
│   │   ├── Portfolio.ts
│   │   ├── Trade.ts
│   │   └── Strategy.ts
│   ├── services/            # 业务逻辑层
│   │   ├── exchangeService.ts
│   │   ├── portfolioService.ts
│   │   ├── pnlService.ts
│   │   └── strategyService.ts
│   ├── routes/              # 路由层
│   │   ├── auth.ts
│   │   ├── portfolios.ts
│   │   ├── pnl.ts
│   │   └── strategies.ts
│   ├── middleware/          # 中间件
│   │   ├── auth.ts
│   │   ├── validation.ts
│   │   └── errorHandler.ts
│   ├── utils/               # 工具函数
│   │   ├── exchangeAdapters/
│   │   ├── calculations.ts
│   │   └── logger.ts
│   ├── jobs/                # 后台任务
│   │   ├── syncExchangeData.ts
│   │   └── calculateMetrics.ts
│   └── config/              # 配置文件
│       ├── database.ts
│       ├── redis.ts
│       └── exchanges.ts
├── prisma/
│   ├── schema.prisma
│   └── migrations/
├── docker-compose.yml
├── Dockerfile
└── package.json
```

## 前端架构 (MVVM模式)

### 目录结构
```
src/
├── components/              # 视图组件 (View)
│   ├── common/
│   │   ├── LoadingSpinner.tsx
│   │   └── ErrorBoundary.tsx
│   ├── dashboard/
│   │   ├── PerformanceCards.tsx
│   │   ├── PnLTable.tsx
│   │   └── PortfolioChart.tsx
│   └── layout/
│       ├── Header.tsx
│       └── Sidebar.tsx
├── stores/                  # 状态管理 (ViewModel)
│   ├── useAuthStore.ts
│   ├── usePortfolioStore.ts
│   ├── usePnLStore.ts
│   └── useSettingsStore.ts
├── services/                # API服务层
│   ├── api.ts
│   ├── authService.ts
│   ├── portfolioService.ts
│   └── pnlService.ts
├── types/                   # TypeScript类型定义 (Model)
│   ├── auth.ts
│   ├── portfolio.ts
│   ├── pnl.ts
│   └── api.ts
├── hooks/                   # 自定义Hooks
│   ├── useAuth.ts
│   ├── usePortfolio.ts
│   └── useWebSocket.ts
├── utils/                   # 工具函数
│   ├── formatters.ts
│   ├── calculations.ts
│   └── constants.ts
└── pages/                   # 页面组件
    ├── Dashboard.tsx
    ├── Portfolio.tsx
    └── Settings.tsx
```

## 数据库设计

### 核心表结构
```sql
-- 用户表
CREATE TABLE users (
  id SERIAL PRIMARY KEY,
  username VARCHAR(50) UNIQUE NOT NULL,
  email VARCHAR(100) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 交易所账户表
CREATE TABLE exchange_accounts (
  id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES users(id),
  exchange VARCHAR(20) NOT NULL, -- binance, bybit, okx
  account_name VARCHAR(50) NOT NULL,
  api_key VARCHAR(255) NOT NULL,
  api_secret VARCHAR(255) NOT NULL,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 投资组合表
CREATE TABLE portfolios (
  id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES users(id),
  name VARCHAR(100) NOT NULL,
  description TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 交易记录表
CREATE TABLE trades (
  id SERIAL PRIMARY KEY,
  portfolio_id INTEGER REFERENCES portfolios(id),
  exchange_account_id INTEGER REFERENCES exchange_accounts(id),
  symbol VARCHAR(20) NOT NULL,
  side VARCHAR(4) NOT NULL, -- buy, sell
  quantity DECIMAL(20, 8) NOT NULL,
  price DECIMAL(20, 8) NOT NULL,
  fee DECIMAL(20, 8) DEFAULT 0,
  trade_time TIMESTAMP NOT NULL,
  external_id VARCHAR(100), -- 交易所的交易ID
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 策略信号表
CREATE TABLE strategy_signals (
  id SERIAL PRIMARY KEY,
  portfolio_id INTEGER REFERENCES portfolios(id),
  strategy_name VARCHAR(100) NOT NULL,
  symbol VARCHAR(20) NOT NULL,
  signal_type VARCHAR(10) NOT NULL, -- open, close
  side VARCHAR(4) NOT NULL, -- long, short
  quantity DECIMAL(20, 8),
  price DECIMAL(20, 8),
  metadata JSONB, -- 额外的策略数据
  timestamp TIMESTAMP NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

## API接口设计

### 认证相关
```
POST /api/auth/login          # 登录
POST /api/auth/register       # 注册
POST /api/auth/refresh        # 刷新token
POST /api/auth/logout         # 登出
```

### 投资组合相关
```
GET  /api/portfolios          # 获取投资组合列表
POST /api/portfolios          # 创建投资组合
GET  /api/portfolios/:id      # 获取特定投资组合
PUT  /api/portfolios/:id      # 更新投资组合
DELETE /api/portfolios/:id    # 删除投资组合
```

### PnL相关
```
GET  /api/pnl/summary         # 获取PnL汇总
GET  /api/pnl/details         # 获取详细PnL记录
GET  /api/pnl/metrics         # 获取绩效指标
```

### 策略回调
```
POST /api/strategies/signal   # 接收策略信号
GET  /api/strategies/signals  # 获取策略信号历史
```

### 交易所账户
```
GET  /api/accounts            # 获取账户列表
POST /api/accounts            # 添加交易所账户
PUT  /api/accounts/:id        # 更新账户配置
DELETE /api/accounts/:id      # 删除账户
POST /api/accounts/:id/sync   # 手动同步账户数据
```

## 交易所API集成

### 支持的交易所
- **Binance**: ccxt库 + REST API + WebSocket
- **Bybit**: ccxt库 + REST API + WebSocket  
- **OKX**: ccxt库 + REST API + WebSocket

### 数据同步策略
1. **实时同步**: WebSocket连接获取实时交易数据
2. **定时同步**: 每小时同步历史交易记录
3. **手动同步**: 用户触发的完整数据同步

### 适配器模式
```typescript
interface ExchangeAdapter {
  getTrades(symbol?: string, since?: number): Promise<Trade[]>;
  getBalance(): Promise<Balance[]>;
  subscribeToTrades(callback: (trade: Trade) => void): void;
}

class BinanceAdapter implements ExchangeAdapter { ... }
class BybitAdapter implements ExchangeAdapter { ... }
class OKXAdapter implements ExchangeAdapter { ... }
```

## 策略集成方案

### 回调API设计
```typescript
// 策略开仓信号
POST /api/strategies/signal
{
  "portfolio_id": 1,
  "strategy_name": "grid_bot_v1",
  "symbol": "BTCUSDT",
  "signal_type": "open",
  "side": "long",
  "quantity": 0.001,
  "price": 45000,
  "metadata": {
    "grid_level": 5,
    "reason": "price_breakout"
  }
}

// 策略平仓信号
POST /api/strategies/signal
{
  "portfolio_id": 1,
  "strategy_name": "grid_bot_v1",
  "symbol": "BTCUSDT",
  "signal_type": "close",
  "side": "long",
  "quantity": 0.001,
  "price": 46000,
  "pnl": 50.0,
  "metadata": {
    "grid_level": 5,
    "reason": "take_profit"
  }
}
```

## 部署架构

### Docker Compose
```yaml
version: '3.8'
services:
  frontend:
    build: ./frontend
    ports:
      - "3000:3000"
    
  backend:
    build: ./backend
    ports:
      - "3001:3001"
    depends_on:
      - postgres
      - redis
      
  postgres:
    image: postgres:15
    environment:
      POSTGRES_DB: rexilion
      POSTGRES_USER: admin
      POSTGRES_PASSWORD: password
      
  redis:
    image: redis:7-alpine
    
  nginx:
    image: nginx:alpine
    ports:
      - "80:80"
    volumes:
      - ./nginx.conf:/etc/nginx/nginx.conf
```

## 开发流程

### 后端开发步骤
1. 设置基础项目结构
2. 配置数据库和Prisma
3. 实现认证系统
4. 开发交易所适配器
5. 实现业务逻辑层
6. 创建API端点
7. 添加后台任务

### 前端开发步骤
1. 重构现有代码为MVVM架构
2. 实现状态管理(Zustand)
3. 创建API服务层
4. 集成认证流程
5. 连接真实API数据

## 下一步实施计划

1. **创建后端项目结构**
2. **实现数据库schema和migration**
3. **开发核心API端点**
4. **重构前端为MVVM架构**
5. **集成交易所API**
6. **实现策略回调系统**
7. **添加实时数据更新**
8. **部署和监控**