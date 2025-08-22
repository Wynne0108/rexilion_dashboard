# Rexilion Trading Dashboard

一个功能完整的加密货币交易监控和分析系统，支持多交易所数据集成、实时策略监控和投资组合分析。

## 🚀 功能特性

### 📊 核心功能
- **多交易所支持**: Binance、Bybit、OKX 等主流交易所
- **实时数据同步**: 自动同步交易记录和账户信息
- **投资组合管理**: 创建和管理多个投资组合
- **策略监控**: 接收策略信号并跟踪性能
- **性能分析**: 详细的PnL分析和风险指标

### 🎯 主要页面
1. **绩效概览**: 关键绩效指标卡片展示
2. **PnL记录**: 详细的交易记录和统计
3. **Portfolio对比**: 不同投资组合的对比分析
4. **策略监控**: 实时策略信号和性能跟踪

### 🔧 技术特性
- **响应式设计**: 支持桌面和移动设备
- **实时更新**: WebSocket推送最新数据
- **数据导出**: 支持CSV、Excel等格式导出
- **RESTful API**: 完整的后端API接口
- **类型安全**: 全TypeScript开发

## 🏗️ 技术架构

### 前端技术栈
- **React 18** + **TypeScript**
- **Zustand** - 状态管理 (MVVM架构)
- **Tailwind CSS** - 样式框架
- **Lucide React** - 图标库
- **Axios** - HTTP客户端
- **Vite** - 构建工具

### 后端技术栈
- **Node.js** + **Express** (MVC架构)
- **Prisma** - ORM和数据库管理
- **PostgreSQL** - 主数据库
- **Redis** - 缓存和任务队列
- **Socket.io** - WebSocket通信
- **CCXT** - 交易所API集成

### 基础设施
- **Docker** + **Docker Compose** - 容器化部署
- **Nginx** - 反向代理和静态文件服务
- **Winston** - 日志管理
- **JWT** - 身份认证

## 📁 项目结构

```
rexilion_dashboard/
├── src/                        # 前端源码
│   ├── components/            # React组件
│   ├── stores/               # Zustand状态管理
│   ├── services/             # API服务层
│   ├── types/                # TypeScript类型定义
│   ├── hooks/                # 自定义Hooks
│   └── utils/                # 工具函数
├── backend/                   # 后端源码
│   ├── src/
│   │   ├── controllers/      # 控制器 (MVC)
│   │   ├── services/         # 业务逻辑层
│   │   ├── models/           # 数据模型
│   │   ├── routes/           # 路由配置
│   │   ├── middleware/       # 中间件
│   │   └── utils/            # 工具函数
│   └── prisma/               # 数据库模式
├── docs/                     # 项目文档
├── docker-compose.yml        # 容器编排
└── nginx.conf               # Nginx配置
```

## 🚦 快速开始

### 环境要求
- Node.js 18+
- PostgreSQL 15+
- Redis 7+
- Docker (可选)

### 安装步骤

1. **克隆项目**
```bash
git clone <repository-url>
cd rexilion_dashboard
```

2. **前端开发**
```bash
# 安装依赖
npm install

# 启动开发服务器
npm run dev
```

3. **后端开发** (如果需要真实数据)
```bash
# 进入后端目录
cd backend

# 安装依赖
npm install

# 配置环境变量
cp .env.example .env

# 数据库初始化
npx prisma migrate dev
npx prisma generate

# 启动后端服务
npm run dev
```

4. **使用Docker (推荐)**
```bash
# 启动所有服务
docker-compose up -d

# 查看服务状态
docker-compose ps
```

## 📖 API文档

### 认证接口
```
POST /api/auth/login          # 用户登录
POST /api/auth/register       # 用户注册
POST /api/auth/refresh        # 刷新token
```

### 投资组合接口
```
GET  /api/portfolios          # 获取投资组合列表
POST /api/portfolios          # 创建投资组合
GET  /api/portfolios/:id/stats # 获取投资组合统计
```

### 策略接口
```
POST /api/strategies/signal   # 接收策略信号
GET  /api/strategies/signals  # 获取信号历史
GET  /api/strategies/performance # 获取策略性能
```

详细API文档请查看 [API文档](./docs/API.md)

## 🔌 策略集成

系统提供简单的Webhook接口供策略程序调用：

### 发送开仓信号
```javascript
fetch('http://your-domain/api/strategies/signal', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Authorization': 'Bearer YOUR_TOKEN'
  },
  body: JSON.stringify({
    portfolio_id: 1,
    strategy_name: 'my_strategy',
    symbol: 'BTCUSDT',
    signal_type: 'open',
    side: 'long',
    quantity: 0.001,
    price: 45000,
    metadata: {
      reason: 'breakout'
    }
  })
});
```

### 发送平仓信号
```javascript
fetch('http://your-domain/api/strategies/signal', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Authorization': 'Bearer YOUR_TOKEN'
  },
  body: JSON.stringify({
    portfolio_id: 1,
    strategy_name: 'my_strategy',
    symbol: 'BTCUSDT',
    signal_type: 'close',
    side: 'long',
    quantity: 0.001,
    price: 46000,
    pnl: 50.0
  })
});
```

## 🔧 配置说明

### 环境变量

**前端 (.env)**
```env
VITE_API_BASE_URL=http://localhost:3001/api
VITE_WS_URL=http://localhost:3001
```

**后端 (.env)**
```env
DATABASE_URL=postgresql://user:pass@localhost:5432/rexilion
REDIS_URL=redis://localhost:6379
JWT_SECRET=your-secret-key
```

### 交易所API配置

在系统中添加交易所账户：
1. 登录系统
2. 进入账户管理
3. 添加交易所API密钥
4. 系统会自动同步交易数据

**注意**: 建议使用只读权限的API密钥以确保安全。

## 📊 性能特性

- **实时数据**: WebSocket推送，延迟 < 100ms
- **数据缓存**: Redis缓存提高查询速度
- **分页查询**: 大数据量下保持流畅
- **虚拟滚动**: 高效渲染大列表
- **懒加载**: 按需加载组件和数据

## 🛡️ 安全特性

- **JWT认证**: 安全的用户身份验证
- **API限流**: 防止滥用和攻击
- **数据加密**: 敏感信息加密存储
- **HTTPS支持**: 全程加密传输
- **权限控制**: 细粒度的访问控制

## 🤝 贡献指南

1. Fork 项目
2. 创建功能分支 (`git checkout -b feature/AmazingFeature`)
3. 提交更改 (`git commit -m 'Add some AmazingFeature'`)
4. 推送到分支 (`git push origin feature/AmazingFeature`)
5. 开启 Pull Request

## 📝 开发计划

- [ ] 支持更多交易所 (Coinbase, Kraken)
- [ ] 移动端应用 (React Native)
- [ ] 高级策略回测功能
- [ ] 自定义指标和图表
- [ ] 邮件/短信通知系统
- [ ] 多语言支持

## 📄 许可证

本项目采用 MIT 许可证 - 查看 [LICENSE](LICENSE) 文件了解详情

## 📞 联系方式

如有问题或建议，请通过以下方式联系：

- 邮箱: support@rexilion.com
- Issues: [GitHub Issues](https://github.com/your-repo/issues)
- 文档: [项目文档](./docs/)

## 🙏 致谢

感谢以下开源项目的支持：
- [React](https://reactjs.org/)
- [Prisma](https://www.prisma.io/)
- [Tailwind CSS](https://tailwindcss.com/)
- [CCXT](https://ccxt.trade/)
- [Socket.io](https://socket.io/)

---

**⭐ 如果这个项目对你有帮助，请给个Star支持一下！**