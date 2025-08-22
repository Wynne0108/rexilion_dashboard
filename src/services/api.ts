// API客户端基础配置

import axios, { AxiosInstance, AxiosRequestConfig, AxiosResponse } from 'axios';
import { ApiResponse, ApiError } from '../types/api';

class ApiClient {
  private instance: AxiosInstance;
  private baseURL: string;

  constructor() {
    this.baseURL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3001/api';
    
    this.instance = axios.create({
      baseURL: this.baseURL,
      timeout: 30000,
      headers: {
        'Content-Type': 'application/json',
      },
    });

    this.setupInterceptors();
  }

  private setupInterceptors(): void {
    // 请求拦截器 - 添加认证token
    this.instance.interceptors.request.use(
      (config) => {
        const token = this.getAuthToken();
        if (token) {
          config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
      },
      (error) => {
        return Promise.reject(this.createApiError(error));
      }
    );

    // 响应拦截器 - 处理通用错误
    this.instance.interceptors.response.use(
      (response: AxiosResponse) => response,
      async (error) => {
        const apiError = this.createApiError(error);
        
        // 处理token过期
        if (error.response?.status === 401) {
          await this.handleTokenRefresh();
          // 重试原请求
          return this.instance.request(error.config);
        }
        
        // 处理网络错误
        if (!error.response) {
          console.error('Network error:', error.message);
        }
        
        return Promise.reject(apiError);
      }
    );
  }

  private getAuthToken(): string | null {
    return localStorage.getItem('auth_token');
  }

  private setAuthToken(token: string): void {
    localStorage.setItem('auth_token', token);
  }

  private removeAuthToken(): void {
    localStorage.removeItem('auth_token');
    localStorage.removeItem('refresh_token');
  }

  private async handleTokenRefresh(): Promise<void> {
    const refreshToken = localStorage.getItem('refresh_token');
    
    if (!refreshToken) {
      this.removeAuthToken();
      window.location.href = '/login';
      return;
    }

    try {
      const response = await axios.post(`${this.baseURL}/auth/refresh`, {
        refresh_token: refreshToken
      });
      
      const { token, refresh_token } = response.data.data;
      this.setAuthToken(token);
      localStorage.setItem('refresh_token', refresh_token);
      
    } catch (error) {
      console.error('Token refresh failed:', error);
      this.removeAuthToken();
      window.location.href = '/login';
    }
  }

  private createApiError(error: any): ApiError {
    if (error.response) {
      // 服务器响应错误
      return {
        message: error.response.data?.message || 'Server error',
        code: error.response.data?.code,
        status: error.response.status,
        details: error.response.data?.details || error.response.data
      };
    } else if (error.request) {
      // 网络错误
      return {
        message: 'Network error - please check your connection',
        code: 'NETWORK_ERROR',
        status: 0
      };
    } else {
      // 其他错误
      return {
        message: error.message || 'Unknown error',
        code: 'UNKNOWN_ERROR'
      };
    }
  }

  // 通用HTTP方法
  async get<T = any>(url: string, config?: AxiosRequestConfig): Promise<ApiResponse<T>> {
    const response = await this.instance.get(url, config);
    return this.processResponse<T>(response);
  }

  async post<T = any>(url: string, data?: any, config?: AxiosRequestConfig): Promise<ApiResponse<T>> {
    const response = await this.instance.post(url, data, config);
    return this.processResponse<T>(response);
  }

  async put<T = any>(url: string, data?: any, config?: AxiosRequestConfig): Promise<ApiResponse<T>> {
    const response = await this.instance.put(url, data, config);
    return this.processResponse<T>(response);
  }

  async patch<T = any>(url: string, data?: any, config?: AxiosRequestConfig): Promise<ApiResponse<T>> {
    const response = await this.instance.patch(url, data, config);
    return this.processResponse<T>(response);
  }

  async delete<T = any>(url: string, config?: AxiosRequestConfig): Promise<ApiResponse<T>> {
    const response = await this.instance.delete(url, config);
    return this.processResponse<T>(response);
  }

  private processResponse<T>(response: AxiosResponse): ApiResponse<T> {
    return {
      success: response.data.success !== false,
      data: response.data.data || response.data,
      message: response.data.message,
      errors: response.data.errors
    };
  }

  // 文件上传
  async uploadFile<T = any>(url: string, file: File, onProgress?: (progress: number) => void): Promise<ApiResponse<T>> {
    const formData = new FormData();
    formData.append('file', file);

    const config: AxiosRequestConfig = {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
      onUploadProgress: (progressEvent) => {
        if (onProgress && progressEvent.total) {
          const progress = Math.round((progressEvent.loaded * 100) / progressEvent.total);
          onProgress(progress);
        }
      },
    };

    const response = await this.instance.post(url, formData, config);
    return this.processResponse<T>(response);
  }

  // 下载文件
  async downloadFile(url: string, filename?: string): Promise<void> {
    const response = await this.instance.get(url, {
      responseType: 'blob',
    });

    const blob = new Blob([response.data]);
    const downloadUrl = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = downloadUrl;
    link.download = filename || 'download';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(downloadUrl);
  }

  // 设置认证信息
  setAuth(token: string, refreshToken?: string): void {
    this.setAuthToken(token);
    if (refreshToken) {
      localStorage.setItem('refresh_token', refreshToken);
    }
  }

  // 清除认证信息
  clearAuth(): void {
    this.removeAuthToken();
  }

  // 检查是否已认证
  isAuthenticated(): boolean {
    return !!this.getAuthToken();
  }
}

// 导出单例实例
export const apiClient = new ApiClient();
export default apiClient;