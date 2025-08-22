# Rexilion Trading Dashboard - 实施指南

## 概述
本文档提供了完整的实施步骤，用于构建一个支持真实数据的加密货币交易 Dashboard 系统。

## 项目结构

```
rexilion_dashboard/
├── frontend/                    # React前端项目
│   ├── src/
│   │   ├── components/         # UI组件
│   │   ├── stores/            # Zustand状态管理
│   │   ├── services/          # API服务层
│   │   ├── types/             # TypeScript类型
│   │   ├── hooks/             # 自定义Hooks
│   │   ├── utils/             # 工具函数
│   │   └── pages/             # 页面组件
│   ├── package.json
│   └── vite.config.ts
├── backend/                     # Node.js后端项目
│   ├── src/
│   │   ├── controllers/       # 控制器层
│   │   ├── services/          # 业务逻辑层
│   │   ├── models/           # 数据模型
│   │   ├── routes/           # 路由层
│   │   ├── middleware/       # 中间件
│   │   ├── utils/            # 工具函数
│   │   ├── jobs/             # 后台任务
│   │   └── config/           # 配置文件
│   ├── prisma/
│   │   └── schema.prisma     # 数据库模式
│   ├── package.json
│   └── Dockerfile
├── docker-compose.yml          # 容器编排
├── nginx.conf                  # Nginx配置
├── ARCHITECTURE.md             # 架构文档
└── README.md                   # 项目说明
```

## 实施步骤

### 第一阶段：基础设施搭建

#### 1. 后端项目初始化

```bash
# 创建后端目录
mkdir backend
cd backend

# 初始化Node.js项目
npm init -y

# 安装依赖
npm install express prisma @prisma/client
npm install typescript @types/node @types/express ts-node nodemon --save-dev
npm install cors helmet morgan winston
npm install jsonwebtoken bcryptjs joi
npm install ccxt ws bull redis
npm install axios dotenv

# 安装类型定义
npm install @types/jsonwebtoken @types/bcryptjs @types/cors --save-dev
```

#### 2. 数据库配置

```bash
# 初始化Prisma
npx prisma init

# 配置数据库连接 (.env)
DATABASE_URL="postgresql://username:password@localhost:5432/rexilion"
REDIS_URL="redis://localhost:6379"
JWT_SECRET="your-jwt-secret"
```

```bash
# 生成数据库
npx prisma migrate dev --name init
npx prisma generate
```

#### 3. 基础配置文件

创建 `backend/src/config/database.ts`:
```typescript
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient({
  log: ['query', 'info', 'warn', 'error'],
});

export default prisma;
```

创建 `backend/src/config/redis.ts`:
```typescript
import Redis from 'ioredis';

const redis = new Redis(process.env.REDIS_URL || 'redis://localhost:6379');

export default redis;
```

### 第二阶段：核心功能开发

#### 1. 认证系统

创建 `backend/src/middleware/auth.ts`:
```typescript
import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export const authenticate = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const token = req.header('Authorization')?.replace('Bearer ', '');
    
    if (!token) {
      return res.status(401).json({ message: 'Access denied' });
    }
    
    const decoded = jwt.verify(token, process.env.JWT_SECRET!) as any;
    const user = await prisma.user.findUnique({ where: { id: decoded.userId } });
    
    if (!user) {
      return res.status(401).json({ message: 'User not found' });
    }
    
    req.user = user;
    next();
  } catch (error) {
    res.status(401).json({ message: 'Invalid token' });
  }
};
```

#### 2. 交易所API集成

实现剩余的交易所适配器：

创建 `backend/src/utils/exchangeAdapters/BybitAdapter.ts`:
```typescript
import { BaseExchangeAdapter } from './BaseAdapter';
// 实现Bybit适配器...
```

创建 `backend/src/utils/exchangeAdapters/OKXAdapter.ts`:
```typescript
import { BaseExchangeAdapter } from './BaseAdapter';
// 实现OKX适配器...
```

#### 3. 数据同步任务

创建 `backend/src/jobs/syncExchangeData.ts`:
```typescript
import Queue from 'bull';
import { ExchangeAdapterFactory } from '../utils/exchangeAdapters/AdapterFactory';
import prisma from '../config/database';

const syncQueue = new Queue('exchange sync', process.env.REDIS_URL!);

syncQueue.process('syncTrades', async (job) => {
  const { exchangeAccountId } = job.data;
  
  // 获取交易所账户信息
  const account = await prisma.exchangeAccount.findUnique({
    where: { id: exchangeAccountId }
  });
  
  if (!account) return;
  
  // 创建适配器并同步数据
  const adapter = await ExchangeAdapterFactory.createAdapter(
    account.exchange.toLowerCase(),
    {
      apiKey: account.apiKey,
      apiSecret: account.apiSecret,
      passphrase: account.passphrase,
      testnet: account.testnet
    }
  );
  
  const trades = await adapter.getTrades();
  
  // 保存交易数据到数据库
  for (const trade of trades) {
    await prisma.trade.upsert({
      where: {
        externalId_exchangeAccountId: {
          externalId: trade.id,
          exchangeAccountId: account.id
        }
      },
      update: {},
      create: {
        portfolioId: 1, // 需要确定portfolio映射逻辑
        exchangeAccountId: account.id,
        symbol: trade.symbol,
        side: trade.side.toUpperCase() as 'BUY' | 'SELL',
        quantity: trade.quantity.toString(),
        price: trade.price.toString(),
        fee: trade.fee.toString(),
        feeAsset: trade.feeAsset,
        tradeTime: trade.timestamp,
        externalId: trade.id,
        metadata: trade.metadata
      }
    });
  }
});

// 定期同步任务
syncQueue.add('syncTrades', { exchangeAccountId: 1 }, {
  repeat: { cron: '0 * * * *' } // 每小时同步一次
});

export default syncQueue;
```

### 第三阶段：前端重构

#### 1. 更新package.json依赖

```json
{
  "dependencies": {
    "react": "^18.3.1",
    "react-dom": "^18.3.1",
    "zustand": "^5.0.8",
    "axios": "^1.11.0",
    "lucide-react": "^0.344.0",
    "@tanstack/react-query": "^5.0.0",
    "recharts": "^2.12.0",
    "date-fns": "^3.0.0",
    "clsx": "^2.0.0"
  }
}
```

#### 2. 创建API Hook

创建 `src/hooks/useApi.ts`:
```typescript
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { portfolioService } from '../services/portfolioService';
import { authService } from '../services/authService';

export const usePortfolios = () => {
  return useQuery({
    queryKey: ['portfolios'],
    queryFn: portfolioService.getPortfolios
  });
};

export const usePortfolioStats = (portfolioId: number, timeRange: TimeRange) => {
  return useQuery({
    queryKey: ['portfolio-stats', portfolioId, timeRange],
    queryFn: () => portfolioService.getPortfolioStats(portfolioId, timeRange),
    enabled: !!portfolioId
  });
};

export const useCreatePortfolio = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: portfolioService.createPortfolio,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['portfolios'] });
    }
  });
};
```

#### 3. 更新主应用组件

创建 `src/App.tsx`:
```typescript
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { useAuthStore } from './stores/useAuthStore';
import Dashboard from './pages/Dashboard';
import Login from './pages/Login';
import ProtectedRoute from './components/common/ProtectedRoute';

const queryClient = new QueryClient();

function App() {
  const { isAuthenticated } = useAuthStore();

  return (
    <QueryClientProvider client={queryClient}>
      <Router>
        <div className="min-h-screen bg-gray-900 text-white">
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route
              path="/"
              element={
                <ProtectedRoute>
                  <Dashboard />
                </ProtectedRoute>
              }
            />
          </Routes>
        </div>
      </Router>
    </QueryClientProvider>
  );
}

export default App;
```

### 第四阶段：WebSocket实时更新

#### 1. 后端WebSocket服务

创建 `backend/src/websocket/server.ts`:
```typescript
import { Server } from 'socket.io';
import { Server as HttpServer } from 'http';
import jwt from 'jsonwebtoken';

export const setupWebSocket = (server: HttpServer) => {
  const io = new Server(server, {
    cors: {
      origin: process.env.FRONTEND_URL || "http://localhost:3000",
      methods: ["GET", "POST"]
    }
  });

  // 认证中间件
  io.use((socket, next) => {
    const token = socket.handshake.auth.token;
    
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET!) as any;
      socket.userId = decoded.userId;
      next();
    } catch (err) {
      next(new Error('Authentication error'));
    }
  });

  io.on('connection', (socket) => {
    console.log('User connected:', socket.userId);

    // 加入用户房间
    socket.join(`user:${socket.userId}`);

    // 订阅投资组合更新
    socket.on('subscribe:portfolio', (portfolioId) => {
      socket.join(`portfolio:${portfolioId}`);
    });

    socket.on('disconnect', () => {
      console.log('User disconnected:', socket.userId);
    });
  });

  return io;
};
```

#### 2. 前端WebSocket Hook

创建 `src/hooks/useWebSocket.ts`:
```typescript
import { useEffect, useRef } from 'react';
import { io, Socket } from 'socket.io-client';
import { useAuthStore } from '../stores/useAuthStore';

export const useWebSocket = () => {
  const socketRef = useRef<Socket | null>(null);
  const { token, isAuthenticated } = useAuthStore();

  useEffect(() => {
    if (isAuthenticated && token) {
      socketRef.current = io(process.env.REACT_APP_WS_URL || 'http://localhost:3001', {
        auth: { token }
      });

      socketRef.current.on('connect', () => {
        console.log('WebSocket connected');
      });

      socketRef.current.on('disconnect', () => {
        console.log('WebSocket disconnected');
      });

      return () => {
        socketRef.current?.disconnect();
      };
    }
  }, [isAuthenticated, token]);

  const subscribeToPortfolio = (portfolioId: number) => {
    socketRef.current?.emit('subscribe:portfolio', portfolioId);
  };

  const onPortfolioUpdate = (callback: (data: any) => void) => {
    socketRef.current?.on('portfolio:update', callback);
    
    return () => {
      socketRef.current?.off('portfolio:update', callback);
    };
  };

  return {
    subscribeToPortfolio,
    onPortfolioUpdate
  };
};
```

### 第五阶段：部署配置

#### 1. Docker配置

创建 `backend/Dockerfile`:
```dockerfile
FROM node:18-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci --only=production

COPY . .
RUN npx prisma generate
RUN npm run build

EXPOSE 3001

CMD ["npm", "start"]
```

创建 `frontend/Dockerfile`:
```dockerfile
FROM node:18-alpine as builder

WORKDIR /app
COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run build

FROM nginx:alpine
COPY --from=builder /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/nginx.conf

EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
```

#### 2. Docker Compose

创建 `docker-compose.yml`:
```yaml
version: '3.8'

services:
  postgres:
    image: postgres:15
    environment:
      POSTGRES_DB: rexilion
      POSTGRES_USER: admin
      POSTGRES_PASSWORD: password123
    volumes:
      - postgres_data:/var/lib/postgresql/data
    ports:
      - "5432:5432"

  redis:
    image: redis:7-alpine
    ports:
      - "6379:6379"

  backend:
    build: ./backend
    environment:
      DATABASE_URL: postgresql://admin:password123@postgres:5432/rexilion
      REDIS_URL: redis://redis:6379
      JWT_SECRET: your-super-secret-jwt-key
    depends_on:
      - postgres
      - redis
    ports:
      - "3001:3001"

  frontend:
    build: ./frontend
    environment:
      VITE_API_BASE_URL: http://localhost:3001/api
    ports:
      - "3000:80"
    depends_on:
      - backend

volumes:
  postgres_data:
```

#### 3. 环境配置

创建 `backend/.env.example`:
```env
DATABASE_URL="postgresql://admin:password123@localhost:5432/rexilion"
REDIS_URL="redis://localhost:6379"
JWT_SECRET="your-super-secret-jwt-key"
JWT_REFRESH_SECRET="your-refresh-secret"
JWT_EXPIRES_IN="1h"
JWT_REFRESH_EXPIRES_IN="7d"

# 交易所API配置
BINANCE_API_URL="https://api.binance.com"
BYBIT_API_URL="https://api.bybit.com"
OKX_API_URL="https://www.okx.com"

# WebSocket配置
WS_PORT=3002
FRONTEND_URL="http://localhost:3000"

# 邮件配置
SMTP_HOST="smtp.gmail.com"
SMTP_PORT=587
SMTP_USER="your-email@gmail.com"
SMTP_PASS="your-app-password"

# 文件上传
UPLOAD_PATH="./uploads"
MAX_FILE_SIZE="10MB"
```

创建 `frontend/.env.example`:
```env
VITE_API_BASE_URL="http://localhost:3001/api"
VITE_WS_URL="http://localhost:3001"
VITE_APP_NAME="Rexilion Trading Dashboard"
```

### 第六阶段：测试和监控

#### 1. 后端测试

```bash
npm install jest supertest @types/jest @types/supertest --save-dev
```

创建 `backend/src/__tests__/auth.test.ts`:
```typescript
import request from 'supertest';
import app from '../app';

describe('Authentication', () => {
  test('should login with valid credentials', async () => {
    const response = await request(app)
      .post('/api/auth/login')
      .send({
        email: 'test@example.com',
        password: 'password123'
      });

    expect(response.status).toBe(200);
    expect(response.body.data.token).toBeDefined();
  });
});
```

#### 2. 监控配置

创建 `backend/src/monitoring/metrics.ts`:
```typescript
import prometheus from 'prom-client';

// 创建指标
const httpRequestDuration = new prometheus.Histogram({
  name: 'http_request_duration_seconds',
  help: 'Duration of HTTP requests in seconds',
  labelNames: ['method', 'route', 'status']
});

const activeConnections = new prometheus.Gauge({
  name: 'websocket_active_connections',
  help: 'Number of active WebSocket connections'
});

export { httpRequestDuration, activeConnections };
```

## 部署流程

### 本地开发环境

```bash
# 1. 启动基础服务
docker-compose up postgres redis -d

# 2. 后端开发
cd backend
npm install
npx prisma migrate dev
npm run dev

# 3. 前端开发
cd frontend
npm install
npm run dev
```

### 生产环境部署

```bash
# 1. 构建并启动所有服务
docker-compose up -d

# 2. 运行数据库迁移
docker-compose exec backend npx prisma migrate deploy

# 3. 检查服务状态
docker-compose ps
```

## 性能优化建议

1. **数据库优化**
   - 为交易表添加适当的索引
   - 使用连接池管理数据库连接
   - 实现读写分离

2. **缓存策略**
   - Redis缓存计算结果
   - 前端使用React Query缓存
   - CDN加速静态资源

3. **API优化**
   - 实现分页查询
   - 使用数据压缩
   - API速率限制

4. **前端优化**
   - 代码分割和懒加载
   - 虚拟滚动处理大数据
   - PWA支持离线使用

## 安全考虑

1. **API安全**
   - HTTPS加密传输
   - JWT token安全存储
   - API访问频率限制
   - 输入验证和清理

2. **数据安全**
   - 敏感数据加密存储
   - 定期数据备份
   - 访问日志记录

3. **交易所API安全**
   - API密钥加密存储
   - 只读权限配置
   - 定期密钥轮换

这个实施指南提供了完整的开发和部署流程，可以根据实际需求进行调整和扩展。