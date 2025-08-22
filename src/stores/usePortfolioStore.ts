// 投资组合状态管理 (MVVM中的ViewModel)

import { create } from 'zustand';
import { 
  Portfolio, 
  PortfolioRequest, 
  PortfolioStats, 
  PortfolioComparison 
} from '../types/portfolio';
import { TimeRange } from '../types/api';
import { portfolioService } from '../services/portfolioService';

interface PortfolioState {
  // 状态
  portfolios: Portfolio[];
  selectedPortfolio: Portfolio | null;
  portfolioStats: Record<number, PortfolioStats>;
  comparison: PortfolioComparison | null;
  isLoading: boolean;
  error: string | null;
  
  // 筛选和时间范围
  timeRange: TimeRange;
  selectedPortfolioIds: number[];
  
  // 操作
  fetchPortfolios: () => Promise<void>;
  fetchPortfolio: (id: number) => Promise<void>;
  createPortfolio: (portfolioData: PortfolioRequest) => Promise<Portfolio>;
  updatePortfolio: (id: number, portfolioData: Partial<PortfolioRequest>) => Promise<void>;
  deletePortfolio: (id: number) => Promise<void>;
  
  // 统计相关
  fetchPortfolioStats: (id: number, timeRange?: TimeRange) => Promise<void>;
  fetchBatchPortfolioStats: (portfolioIds: number[], timeRange?: TimeRange) => Promise<void>;
  comparePortfolios: (portfolioIds: number[], timeRange?: TimeRange) => Promise<void>;
  
  // 选择和筛选
  setSelectedPortfolio: (portfolio: Portfolio | null) => void;
  setTimeRange: (timeRange: TimeRange) => void;
  setSelectedPortfolioIds: (ids: number[]) => void;
  togglePortfolioSelection: (id: number) => void;
  
  // 工具函数
  clearError: () => void;
  setLoading: (loading: boolean) => void;
  
  // 导出和其他操作
  exportPortfolioData: (id: number, format?: 'csv' | 'xlsx' | 'json', timeRange?: TimeRange) => Promise<void>;
  clonePortfolio: (id: number, newName: string) => Promise<Portfolio>;
  recalculateMetrics: (id: number) => Promise<void>;
}

// 默认时间范围：最近1个月
const defaultTimeRange: TimeRange = {
  start: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
  end: new Date(),
  preset: '1M'
};

export const usePortfolioStore = create<PortfolioState>((set, get) => ({
  // 初始状态
  portfolios: [],
  selectedPortfolio: null,
  portfolioStats: {},
  comparison: null,
  isLoading: false,
  error: null,
  timeRange: defaultTimeRange,
  selectedPortfolioIds: [],

  // 获取投资组合列表
  fetchPortfolios: async () => {
    set({ isLoading: true, error: null });
    
    try {
      const portfolios = await portfolioService.getPortfolios();
      
      set({
        portfolios,
        isLoading: false,
        error: null
      });
      
    } catch (error: any) {
      set({
        isLoading: false,
        error: error.message || 'Failed to fetch portfolios'
      });
      throw error;
    }
  },

  // 获取单个投资组合
  fetchPortfolio: async (id: number) => {
    set({ isLoading: true, error: null });
    
    try {
      const portfolio = await portfolioService.getPortfolio(id);
      
      set((state) => ({
        portfolios: state.portfolios.map(p => p.id === id ? portfolio : p),
        selectedPortfolio: portfolio,
        isLoading: false,
        error: null
      }));
      
    } catch (error: any) {
      set({
        isLoading: false,
        error: error.message || 'Failed to fetch portfolio'
      });
      throw error;
    }
  },

  // 创建投资组合
  createPortfolio: async (portfolioData: PortfolioRequest): Promise<Portfolio> => {
    set({ isLoading: true, error: null });
    
    try {
      const newPortfolio = await portfolioService.createPortfolio(portfolioData);
      
      set((state) => ({
        portfolios: [...state.portfolios, newPortfolio],
        isLoading: false,
        error: null
      }));
      
      return newPortfolio;
      
    } catch (error: any) {
      set({
        isLoading: false,
        error: error.message || 'Failed to create portfolio'
      });
      throw error;
    }
  },

  // 更新投资组合
  updatePortfolio: async (id: number, portfolioData: Partial<PortfolioRequest>) => {
    set({ isLoading: true, error: null });
    
    try {
      const updatedPortfolio = await portfolioService.updatePortfolio(id, portfolioData);
      
      set((state) => ({
        portfolios: state.portfolios.map(p => p.id === id ? updatedPortfolio : p),
        selectedPortfolio: state.selectedPortfolio?.id === id ? updatedPortfolio : state.selectedPortfolio,
        isLoading: false,
        error: null
      }));
      
    } catch (error: any) {
      set({
        isLoading: false,
        error: error.message || 'Failed to update portfolio'
      });
      throw error;
    }
  },

  // 删除投资组合
  deletePortfolio: async (id: number) => {
    set({ isLoading: true, error: null });
    
    try {
      await portfolioService.deletePortfolio(id);
      
      set((state) => ({
        portfolios: state.portfolios.filter(p => p.id !== id),
        selectedPortfolio: state.selectedPortfolio?.id === id ? null : state.selectedPortfolio,
        portfolioStats: Object.fromEntries(
          Object.entries(state.portfolioStats).filter(([key]) => parseInt(key) !== id)
        ),
        selectedPortfolioIds: state.selectedPortfolioIds.filter(pid => pid !== id),
        isLoading: false,
        error: null
      }));
      
    } catch (error: any) {
      set({
        isLoading: false,
        error: error.message || 'Failed to delete portfolio'
      });
      throw error;
    }
  },

  // 获取投资组合统计数据
  fetchPortfolioStats: async (id: number, timeRange?: TimeRange) => {
    set({ isLoading: true, error: null });
    
    try {
      const stats = await portfolioService.getPortfolioStats(id, timeRange);
      
      set((state) => ({
        portfolioStats: {
          ...state.portfolioStats,
          [id]: stats
        },
        isLoading: false,
        error: null
      }));
      
    } catch (error: any) {
      set({
        isLoading: false,
        error: error.message || 'Failed to fetch portfolio stats'
      });
      throw error;
    }
  },

  // 批量获取投资组合统计数据
  fetchBatchPortfolioStats: async (portfolioIds: number[], timeRange?: TimeRange) => {
    set({ isLoading: true, error: null });
    
    try {
      const statsArray = await portfolioService.getBatchPortfolioStats(portfolioIds, timeRange);
      
      const statsMap = statsArray.reduce((acc, stats) => {
        acc[stats.portfolio_id] = stats;
        return acc;
      }, {} as Record<number, PortfolioStats>);
      
      set((state) => ({
        portfolioStats: {
          ...state.portfolioStats,
          ...statsMap
        },
        isLoading: false,
        error: null
      }));
      
    } catch (error: any) {
      set({
        isLoading: false,
        error: error.message || 'Failed to fetch batch portfolio stats'
      });
      throw error;
    }
  },

  // 投资组合对比分析
  comparePortfolios: async (portfolioIds: number[], timeRange?: TimeRange) => {
    set({ isLoading: true, error: null });
    
    try {
      const comparison = await portfolioService.comparePortfolios(portfolioIds, timeRange);
      
      set({
        comparison,
        isLoading: false,
        error: null
      });
      
    } catch (error: any) {
      set({
        comparison: null,
        isLoading: false,
        error: error.message || 'Failed to compare portfolios'
      });
      throw error;
    }
  },

  // 设置选中的投资组合
  setSelectedPortfolio: (portfolio: Portfolio | null) => {
    set({ selectedPortfolio: portfolio });
  },

  // 设置时间范围
  setTimeRange: (timeRange: TimeRange) => {
    set({ timeRange });
    
    // 自动重新获取统计数据
    const { selectedPortfolioIds, fetchBatchPortfolioStats, comparePortfolios } = get();
    
    if (selectedPortfolioIds.length > 0) {
      fetchBatchPortfolioStats(selectedPortfolioIds, timeRange);
      
      if (selectedPortfolioIds.length > 1) {
        comparePortfolios(selectedPortfolioIds, timeRange);
      }
    }
  },

  // 设置选中的投资组合ID列表
  setSelectedPortfolioIds: (ids: number[]) => {
    set({ selectedPortfolioIds: ids });
    
    // 自动获取统计数据和对比分析
    const { timeRange, fetchBatchPortfolioStats, comparePortfolios } = get();
    
    if (ids.length > 0) {
      fetchBatchPortfolioStats(ids, timeRange);
      
      if (ids.length > 1) {
        comparePortfolios(ids, timeRange);
      }
    } else {
      set({ comparison: null });
    }
  },

  // 切换投资组合选择状态
  togglePortfolioSelection: (id: number) => {
    set((state) => {
      const newSelectedIds = state.selectedPortfolioIds.includes(id)
        ? state.selectedPortfolioIds.filter(pid => pid !== id)
        : [...state.selectedPortfolioIds, id];
      
      return { selectedPortfolioIds: newSelectedIds };
    });
    
    // 触发数据更新
    const { selectedPortfolioIds, timeRange, fetchBatchPortfolioStats, comparePortfolios } = get();
    
    if (selectedPortfolioIds.length > 0) {
      fetchBatchPortfolioStats(selectedPortfolioIds, timeRange);
      
      if (selectedPortfolioIds.length > 1) {
        comparePortfolios(selectedPortfolioIds, timeRange);
      }
    } else {
      set({ comparison: null });
    }
  },

  // 清除错误
  clearError: () => {
    set({ error: null });
  },

  // 设置加载状态
  setLoading: (loading: boolean) => {
    set({ isLoading: loading });
  },

  // 导出投资组合数据
  exportPortfolioData: async (id: number, format = 'csv' as const, timeRange?: TimeRange) => {
    set({ isLoading: true, error: null });
    
    try {
      await portfolioService.exportPortfolioData(id, format, timeRange);
      
      set({
        isLoading: false,
        error: null
      });
      
    } catch (error: any) {
      set({
        isLoading: false,
        error: error.message || 'Failed to export portfolio data'
      });
      throw error;
    }
  },

  // 复制投资组合
  clonePortfolio: async (id: number, newName: string): Promise<Portfolio> => {
    set({ isLoading: true, error: null });
    
    try {
      const clonedPortfolio = await portfolioService.clonePortfolio(id, newName);
      
      set((state) => ({
        portfolios: [...state.portfolios, clonedPortfolio],
        isLoading: false,
        error: null
      }));
      
      return clonedPortfolio;
      
    } catch (error: any) {
      set({
        isLoading: false,
        error: error.message || 'Failed to clone portfolio'
      });
      throw error;
    }
  },

  // 重新计算指标
  recalculateMetrics: async (id: number) => {
    set({ isLoading: true, error: null });
    
    try {
      await portfolioService.recalculateMetrics(id);
      
      // 重新获取统计数据
      const { timeRange, fetchPortfolioStats } = get();
      await fetchPortfolioStats(id, timeRange);
      
      set({
        isLoading: false,
        error: null
      });
      
    } catch (error: any) {
      set({
        isLoading: false,
        error: error.message || 'Failed to recalculate metrics'
      });
      throw error;
    }
  }
}));