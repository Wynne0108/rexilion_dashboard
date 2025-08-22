import React, { useState, useMemo } from 'react';
import { TrendingUp, TrendingDown, DollarSign, Activity, Calendar, Users, BarChart3, PieChart } from 'lucide-react';

// Mock data types
interface Account {
  id: string;
  name: string;
  exchange: 'binance' | 'bybit' | 'okx';
}

interface PnLRecord {
  id: string;
  date: string;
  symbol: string;
  side: 'long' | 'short';
  entryPrice: number;
  exitPrice: number;
  quantity: number;
  pnl: number;
  fee: number;
  accountId: string;
}

interface PerformanceMetrics {
  totalProfit: number;
  totalTrades: number;
  winRate: number;
  maxDrawdown: number;
  sharpeRatio: number;
  profitFactor: number;
}

interface Portfolio {
  id: string;
  name: string;
  accounts: string[];
  totalValue: number;
  dailyPnl: number;
}

// Mock data
const mockAccounts: Account[] = [
  { id: 'binance-main', name: 'Main Account', exchange: 'binance' },
  { id: 'binance-alt', name: 'Alt Trading', exchange: 'binance' },
  { id: 'bybit-futures', name: 'Futures Account', exchange: 'bybit' },
  { id: 'okx-spot', name: 'Spot Trading', exchange: 'okx' },
];

const mockPnLRecords: PnLRecord[] = [
  { id: '1', date: '2024-01-15', symbol: 'BTCUSDT', side: 'long', entryPrice: 42000, exitPrice: 43500, quantity: 0.1, pnl: 150, fee: 5, accountId: 'binance-main' },
  { id: '2', date: '2024-01-14', symbol: 'ETHUSDT', side: 'short', entryPrice: 2600, exitPrice: 2550, quantity: 1, pnl: 50, fee: 3, accountId: 'binance-alt' },
  { id: '3', date: '2024-01-13', symbol: 'SOLUSDT', side: 'long', entryPrice: 100, exitPrice: 95, quantity: 5, pnl: -25, fee: 2, accountId: 'bybit-futures' },
  { id: '4', date: '2024-01-12', symbol: 'ADAUSDT', side: 'long', entryPrice: 0.5, exitPrice: 0.52, quantity: 1000, pnl: 20, fee: 1, accountId: 'okx-spot' },
  { id: '5', date: '2024-01-11', symbol: 'DOTUSDT', side: 'short', entryPrice: 7.2, exitPrice: 7.0, quantity: 50, pnl: 10, fee: 1.5, accountId: 'binance-main' },
];

const mockPortfolios: Portfolio[] = [
  { id: 'conservative', name: 'Conservative', accounts: ['binance-main', 'okx-spot'], totalValue: 50000, dailyPnl: 125 },
  { id: 'aggressive', name: 'Aggressive', accounts: ['binance-alt', 'bybit-futures'], totalValue: 30000, dailyPnl: -15 },
];

function App() {
  const [activeTab, setActiveTab] = useState<'overview' | 'records' | 'portfolios'>('overview');
  const [selectedTimeRange, setSelectedTimeRange] = useState<'1M' | '3M' | '1Y' | 'custom'>('1M');
  const [selectedAccounts, setSelectedAccounts] = useState<string[]>(mockAccounts.map(acc => acc.id));
  const [customDateRange, setCustomDateRange] = useState({ start: '', end: '' });

  const getExchangeColor = (exchange: string) => {
    switch (exchange) {
      case 'binance': return 'bg-yellow-500';
      case 'bybit': return 'bg-orange-500';
      case 'okx': return 'bg-blue-500';
      default: return 'bg-gray-500';
    }
  };

  const filteredRecords = useMemo(() => {
    return mockPnLRecords.filter(record => selectedAccounts.includes(record.accountId));
  }, [selectedAccounts]);

  const performanceMetrics = useMemo((): PerformanceMetrics => {
    const records = filteredRecords;
    const totalProfit = records.reduce((sum, record) => sum + record.pnl, 0);
    const totalTrades = records.length;
    const winningTrades = records.filter(record => record.pnl > 0).length;
    const winRate = totalTrades > 0 ? (winningTrades / totalTrades) * 100 : 0;
    
    return {
      totalProfit,
      totalTrades,
      winRate,
      maxDrawdown: -125, // Mock data
      sharpeRatio: 1.85, // Mock data
      profitFactor: 1.45, // Mock data
    };
  }, [filteredRecords]);

  const toggleAccount = (accountId: string) => {
    setSelectedAccounts(prev => 
      prev.includes(accountId) 
        ? prev.filter(id => id !== accountId)
        : [...prev, accountId]
    );
  };

  return (
    <div className="min-h-screen bg-gray-900 text-white">
      {/* Header */}
      <header className="bg-gray-800 border-b border-gray-700 px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <BarChart3 className="h-8 w-8 text-blue-400" />
            <h1 className="text-2xl font-bold">Trading Dashboard</h1>
          </div>
          <div className="flex items-center space-x-4">
            <div className="flex items-center space-x-2 text-sm text-gray-400">
              <Activity className="h-4 w-4" />
              <span>Last updated: {new Date().toLocaleTimeString()}</span>
            </div>
          </div>
        </div>
      </header>

      {/* Navigation Tabs */}
      <nav className="bg-gray-800 border-b border-gray-700">
        <div className="px-6">
          <div className="flex space-x-8">
            {[
              { id: 'overview', label: '绩效概览', icon: TrendingUp },
              { id: 'records', label: 'PnL 记录', icon: DollarSign },
              { id: 'portfolios', label: 'Portfolio 对比', icon: PieChart },
            ].map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                onClick={() => setActiveTab(id as any)}
                className={`flex items-center space-x-2 px-3 py-4 border-b-2 text-sm font-medium transition-colors ${
                  activeTab === id
                    ? 'border-blue-400 text-blue-400'
                    : 'border-transparent text-gray-400 hover:text-gray-200 hover:border-gray-300'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{label}</span>
              </button>
            ))}
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <main className="p-6">
        {/* Controls */}
        <div className="mb-8 grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Time Range Selector */}
          <div className="bg-gray-800 rounded-lg p-4">
            <h3 className="text-lg font-semibold mb-3 flex items-center">
              <Calendar className="h-5 w-5 mr-2 text-blue-400" />
              时间范围
            </h3>
            <div className="flex flex-wrap gap-2 mb-4">
              {['1M', '3M', '1Y', 'custom'].map(range => (
                <button
                  key={range}
                  onClick={() => setSelectedTimeRange(range as any)}
                  className={`px-4 py-2 rounded text-sm font-medium transition-colors ${
                    selectedTimeRange === range
                      ? 'bg-blue-600 text-white'
                      : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
                  }`}
                >
                  {range === 'custom' ? '自定义' : range}
                </button>
              ))}
            </div>
            {selectedTimeRange === 'custom' && (
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="date"
                  value={customDateRange.start}
                  onChange={(e) => setCustomDateRange(prev => ({ ...prev, start: e.target.value }))}
                  className="bg-gray-700 text-white px-3 py-2 rounded border border-gray-600"
                />
                <input
                  type="date"
                  value={customDateRange.end}
                  onChange={(e) => setCustomDateRange(prev => ({ ...prev, end: e.target.value }))}
                  className="bg-gray-700 text-white px-3 py-2 rounded border border-gray-600"
                />
              </div>
            )}
          </div>

          {/* Account Selector */}
          <div className="bg-gray-800 rounded-lg p-4">
            <h3 className="text-lg font-semibold mb-3 flex items-center">
              <Users className="h-5 w-5 mr-2 text-blue-400" />
              账号选择
            </h3>
            <div className="space-y-2">
              {mockAccounts.map(account => (
                <label key={account.id} className="flex items-center space-x-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={selectedAccounts.includes(account.id)}
                    onChange={() => toggleAccount(account.id)}
                    className="rounded border-gray-600 text-blue-600 focus:ring-blue-500"
                  />
                  <div className={`w-3 h-3 rounded-full ${getExchangeColor(account.exchange)}`}></div>
                  <span className="text-sm">{account.exchange.toUpperCase()} - {account.name}</span>
                </label>
              ))}
            </div>
          </div>
        </div>

        {/* Tab Content */}
        {activeTab === 'overview' && (
          <div className="space-y-6">
            {/* Performance Metrics Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              <div className="bg-gray-800 rounded-lg p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-gray-400 text-sm">总盈亏</p>
                    <p className={`text-2xl font-bold ${performanceMetrics.totalProfit >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                      ${performanceMetrics.totalProfit.toFixed(2)}
                    </p>
                  </div>
                  <div className={`p-3 rounded-full ${performanceMetrics.totalProfit >= 0 ? 'bg-green-500/20' : 'bg-red-500/20'}`}>
                    {performanceMetrics.totalProfit >= 0 ? (
                      <TrendingUp className="h-6 w-6 text-green-400" />
                    ) : (
                      <TrendingDown className="h-6 w-6 text-red-400" />
                    )}
                  </div>
                </div>
              </div>

              <div className="bg-gray-800 rounded-lg p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-gray-400 text-sm">胜率</p>
                    <p className="text-2xl font-bold text-blue-400">{performanceMetrics.winRate.toFixed(1)}%</p>
                  </div>
                  <div className="p-3 rounded-full bg-blue-500/20">
                    <Activity className="h-6 w-6 text-blue-400" />
                  </div>
                </div>
              </div>

              <div className="bg-gray-800 rounded-lg p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-gray-400 text-sm">总交易数</p>
                    <p className="text-2xl font-bold text-white">{performanceMetrics.totalTrades}</p>
                  </div>
                  <div className="p-3 rounded-full bg-purple-500/20">
                    <BarChart3 className="h-6 w-6 text-purple-400" />
                  </div>
                </div>
              </div>

              <div className="bg-gray-800 rounded-lg p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-gray-400 text-sm">最大回撤</p>
                    <p className="text-2xl font-bold text-red-400">{performanceMetrics.maxDrawdown.toFixed(2)}%</p>
                  </div>
                  <div className="p-3 rounded-full bg-red-500/20">
                    <TrendingDown className="h-6 w-6 text-red-400" />
                  </div>
                </div>
              </div>

              <div className="bg-gray-800 rounded-lg p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-gray-400 text-sm">夏普比率</p>
                    <p className="text-2xl font-bold text-green-400">{performanceMetrics.sharpeRatio.toFixed(2)}</p>
                  </div>
                  <div className="p-3 rounded-full bg-green-500/20">
                    <TrendingUp className="h-6 w-6 text-green-400" />
                  </div>
                </div>
              </div>

              <div className="bg-gray-800 rounded-lg p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-gray-400 text-sm">盈亏比</p>
                    <p className="text-2xl font-bold text-yellow-400">{performanceMetrics.profitFactor.toFixed(2)}</p>
                  </div>
                  <div className="p-3 rounded-full bg-yellow-500/20">
                    <DollarSign className="h-6 w-6 text-yellow-400" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'records' && (
          <div className="space-y-6">
            {/* PnL Records Table */}
            <div className="bg-gray-800 rounded-lg overflow-hidden">
              <div className="px-6 py-4 border-b border-gray-700">
                <h3 className="text-lg font-semibold">PnL 交易记录</h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-gray-700">
                    <tr>
                      <th className="text-left px-6 py-3 text-sm font-medium text-gray-300">日期</th>
                      <th className="text-left px-6 py-3 text-sm font-medium text-gray-300">交易对</th>
                      <th className="text-left px-6 py-3 text-sm font-medium text-gray-300">方向</th>
                      <th className="text-left px-6 py-3 text-sm font-medium text-gray-300">进场价格</th>
                      <th className="text-left px-6 py-3 text-sm font-medium text-gray-300">出场价格</th>
                      <th className="text-left px-6 py-3 text-sm font-medium text-gray-300">数量</th>
                      <th className="text-left px-6 py-3 text-sm font-medium text-gray-300">PnL</th>
                      <th className="text-left px-6 py-3 text-sm font-medium text-gray-300">手续费</th>
                      <th className="text-left px-6 py-3 text-sm font-medium text-gray-300">账号</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-700">
                    {filteredRecords.map(record => {
                      const account = mockAccounts.find(acc => acc.id === record.accountId);
                      return (
                        <tr key={record.id} className="hover:bg-gray-700/50 transition-colors">
                          <td className="px-6 py-4 text-sm text-gray-300">{record.date}</td>
                          <td className="px-6 py-4 text-sm font-medium text-white">{record.symbol}</td>
                          <td className="px-6 py-4 text-sm">
                            <span className={`px-2 py-1 rounded-full text-xs ${
                              record.side === 'long' ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'
                            }`}>
                              {record.side.toUpperCase()}
                            </span>
                          </td>
                          <td className="px-6 py-4 text-sm text-gray-300">${record.entryPrice.toLocaleString()}</td>
                          <td className="px-6 py-4 text-sm text-gray-300">${record.exitPrice.toLocaleString()}</td>
                          <td className="px-6 py-4 text-sm text-gray-300">{record.quantity}</td>
                          <td className={`px-6 py-4 text-sm font-medium ${record.pnl >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                            ${record.pnl.toFixed(2)}
                          </td>
                          <td className="px-6 py-4 text-sm text-gray-400">${record.fee.toFixed(2)}</td>
                          <td className="px-6 py-4 text-sm">
                            <div className="flex items-center space-x-2">
                              <div className={`w-2 h-2 rounded-full ${getExchangeColor(account?.exchange || '')}`}></div>
                              <span className="text-gray-300">{account?.exchange.toUpperCase()} - {account?.name}</span>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              {/* Summary */}
              <div className="px-6 py-4 bg-gray-700 border-t border-gray-600">
                <div className="flex justify-between items-center">
                  <span className="text-sm text-gray-400">总计: {filteredRecords.length} 笔交易</span>
                  <div className="flex space-x-6 text-sm">
                    <span className="text-gray-400">
                      总盈亏: <span className={`font-medium ${performanceMetrics.totalProfit >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                        ${performanceMetrics.totalProfit.toFixed(2)}
                      </span>
                    </span>
                    <span className="text-gray-400">
                      总手续费: <span className="font-medium text-red-400">
                        ${filteredRecords.reduce((sum, record) => sum + record.fee, 0).toFixed(2)}
                      </span>
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'portfolios' && (
          <div className="space-y-6">
            {/* Portfolio Comparison */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {mockPortfolios.map(portfolio => (
                <div key={portfolio.id} className="bg-gray-800 rounded-lg p-6">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-xl font-semibold">{portfolio.name} Portfolio</h3>
                    <PieChart className="h-6 w-6 text-blue-400" />
                  </div>
                  
                  <div className="space-y-4">
                    <div className="flex justify-between items-center">
                      <span className="text-gray-400">总价值</span>
                      <span className="text-xl font-bold text-white">${portfolio.totalValue.toLocaleString()}</span>
                    </div>
                    
                    <div className="flex justify-between items-center">
                      <span className="text-gray-400">今日 PnL</span>
                      <span className={`text-lg font-medium ${portfolio.dailyPnl >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                        ${portfolio.dailyPnl.toFixed(2)}
                      </span>
                    </div>
                    
                    <div>
                      <span className="text-gray-400 text-sm mb-2 block">包含账号</span>
                      <div className="space-y-2">
                        {portfolio.accounts.map(accountId => {
                          const account = mockAccounts.find(acc => acc.id === accountId);
                          return account ? (
                            <div key={accountId} className="flex items-center space-x-2">
                              <div className={`w-2 h-2 rounded-full ${getExchangeColor(account.exchange)}`}></div>
                              <span className="text-sm text-gray-300">{account.exchange.toUpperCase()} - {account.name}</span>
                            </div>
                          ) : null;
                        })}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

export default App;