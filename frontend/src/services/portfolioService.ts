// 投资组合服务

import { apiClient } from './api';
import { 
  Portfolio, 
  PortfolioRequest, 
  PortfolioStats, 
  PortfolioComparison,
  ApiResponse,
  PaginatedResponse 
} from '../types/portfolio';
import { TimeRange } from '../types/api';

export class PortfolioService {
  // 获取投资组合列表
  async getPortfolios(): Promise<Portfolio[]> {
    const response = await apiClient.get<Portfolio[]>('/portfolios');
    
    if (response.success && response.data) {
      return response.data;
    }
    
    throw new Error(response.message || 'Failed to fetch portfolios');
  }

  // 获取单个投资组合
  async getPortfolio(id: number): Promise<Portfolio> {
    const response = await apiClient.get<Portfolio>(`/portfolios/${id}`);
    
    if (response.success && response.data) {
      return response.data;
    }
    
    throw new Error(response.message || 'Failed to fetch portfolio');
  }

  // 创建投资组合
  async createPortfolio(portfolioData: PortfolioRequest): Promise<Portfolio> {
    const response = await apiClient.post<Portfolio>('/portfolios', portfolioData);
    
    if (response.success && response.data) {
      return response.data;
    }
    
    throw new Error(response.message || 'Failed to create portfolio');
  }

  // 更新投资组合
  async updatePortfolio(id: number, portfolioData: Partial<PortfolioRequest>): Promise<Portfolio> {
    const response = await apiClient.put<Portfolio>(`/portfolios/${id}`, portfolioData);
    
    if (response.success && response.data) {
      return response.data;
    }
    
    throw new Error(response.message || 'Failed to update portfolio');
  }

  // 删除投资组合
  async deletePortfolio(id: number): Promise<void> {
    const response = await apiClient.delete(`/portfolios/${id}`);
    
    if (!response.success) {
      throw new Error(response.message || 'Failed to delete portfolio');
    }
  }

  // 获取投资组合统计数据
  async getPortfolioStats(id: number, timeRange?: TimeRange): Promise<PortfolioStats> {
    const params = new URLSearchParams();
    
    if (timeRange) {
      params.append('start_date', timeRange.start.toISOString());
      params.append('end_date', timeRange.end.toISOString());
      if (timeRange.preset) {
        params.append('preset', timeRange.preset);
      }
    }

    const response = await apiClient.get<PortfolioStats>(
      `/portfolios/${id}/stats?${params.toString()}`
    );
    
    if (response.success && response.data) {
      return response.data;
    }
    
    throw new Error(response.message || 'Failed to fetch portfolio stats');
  }

  // 获取多个投资组合的统计数据
  async getBatchPortfolioStats(portfolioIds: number[], timeRange?: TimeRange): Promise<PortfolioStats[]> {
    const params = new URLSearchParams();
    portfolioIds.forEach(id => params.append('portfolio_ids', id.toString()));
    
    if (timeRange) {
      params.append('start_date', timeRange.start.toISOString());
      params.append('end_date', timeRange.end.toISOString());
      if (timeRange.preset) {
        params.append('preset', timeRange.preset);
      }
    }

    const response = await apiClient.get<PortfolioStats[]>(
      `/portfolios/batch/stats?${params.toString()}`
    );
    
    if (response.success && response.data) {
      return response.data;
    }
    
    throw new Error(response.message || 'Failed to fetch batch portfolio stats');
  }

  // 投资组合对比分析
  async comparePortfolios(portfolioIds: number[], timeRange?: TimeRange): Promise<PortfolioComparison> {
    const params = new URLSearchParams();
    portfolioIds.forEach(id => params.append('portfolio_ids', id.toString()));
    
    if (timeRange) {
      params.append('start_date', timeRange.start.toISOString());
      params.append('end_date', timeRange.end.toISOString());
      if (timeRange.preset) {
        params.append('preset', timeRange.preset);
      }
    }

    const response = await apiClient.get<PortfolioComparison>(
      `/portfolios/compare?${params.toString()}`
    );
    
    if (response.success && response.data) {
      return response.data;
    }
    
    throw new Error(response.message || 'Failed to compare portfolios');
  }

  // 复制投资组合
  async clonePortfolio(id: number, newName: string): Promise<Portfolio> {
    const response = await apiClient.post<Portfolio>(`/portfolios/${id}/clone`, {
      name: newName
    });
    
    if (response.success && response.data) {
      return response.data;
    }
    
    throw new Error(response.message || 'Failed to clone portfolio');
  }

  // 导出投资组合数据
  async exportPortfolioData(id: number, format: 'csv' | 'xlsx' | 'json' = 'csv', timeRange?: TimeRange): Promise<void> {
    const params = new URLSearchParams();
    params.append('format', format);
    
    if (timeRange) {
      params.append('start_date', timeRange.start.toISOString());
      params.append('end_date', timeRange.end.toISOString());
    }

    const filename = `portfolio_${id}_data.${format}`;
    await apiClient.downloadFile(`/portfolios/${id}/export?${params.toString()}`, filename);
  }

  // 获取投资组合历史快照
  async getPortfolioSnapshots(id: number, timeRange?: TimeRange): Promise<any[]> {
    const params = new URLSearchParams();
    
    if (timeRange) {
      params.append('start_date', timeRange.start.toISOString());
      params.append('end_date', timeRange.end.toISOString());
    }

    const response = await apiClient.get<any[]>(
      `/portfolios/${id}/snapshots?${params.toString()}`
    );
    
    if (response.success && response.data) {
      return response.data;
    }
    
    throw new Error(response.message || 'Failed to fetch portfolio snapshots');
  }

  // 重新计算投资组合指标
  async recalculateMetrics(id: number): Promise<void> {
    const response = await apiClient.post(`/portfolios/${id}/recalculate`);
    
    if (!response.success) {
      throw new Error(response.message || 'Failed to recalculate portfolio metrics');
    }
  }

  // 设置投资组合权重
  async setPortfolioWeights(id: number, weights: Record<string, number>): Promise<void> {
    const response = await apiClient.post(`/portfolios/${id}/weights`, { weights });
    
    if (!response.success) {
      throw new Error(response.message || 'Failed to set portfolio weights');
    }
  }

  // 获取投资组合权重
  async getPortfolioWeights(id: number): Promise<Record<string, number>> {
    const response = await apiClient.get<Record<string, number>>(`/portfolios/${id}/weights`);
    
    if (response.success && response.data) {
      return response.data;
    }
    
    throw new Error(response.message || 'Failed to fetch portfolio weights');
  }

  // 获取投资组合风险指标
  async getRiskMetrics(id: number, timeRange?: TimeRange): Promise<any> {
    const params = new URLSearchParams();
    
    if (timeRange) {
      params.append('start_date', timeRange.start.toISOString());
      params.append('end_date', timeRange.end.toISOString());
    }

    const response = await apiClient.get(
      `/portfolios/${id}/risk-metrics?${params.toString()}`
    );
    
    if (response.success && response.data) {
      return response.data;
    }
    
    throw new Error(response.message || 'Failed to fetch risk metrics');
  }
}

// 导出单例实例
export const portfolioService = new PortfolioService();
export default portfolioService;