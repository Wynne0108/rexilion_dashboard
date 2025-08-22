// 认证服务

import { apiClient } from './api';
import { 
  LoginRequest, 
  RegisterRequest, 
  AuthResponse, 
  User,
  ApiResponse 
} from '../types/api';

export class AuthService {
  // 登录
  async login(credentials: LoginRequest): Promise<AuthResponse> {
    const response = await apiClient.post<AuthResponse>('/auth/login', credentials);
    
    if (response.success && response.data) {
      // 保存认证信息
      apiClient.setAuth(response.data.token, response.data.refresh_token);
      return response.data;
    }
    
    throw new Error(response.message || 'Login failed');
  }

  // 注册
  async register(userData: RegisterRequest): Promise<AuthResponse> {
    const response = await apiClient.post<AuthResponse>('/auth/register', userData);
    
    if (response.success && response.data) {
      // 保存认证信息
      apiClient.setAuth(response.data.token, response.data.refresh_token);
      return response.data;
    }
    
    throw new Error(response.message || 'Registration failed');
  }

  // 登出
  async logout(): Promise<void> {
    try {
      await apiClient.post('/auth/logout');
    } catch (error) {
      console.error('Logout error:', error);
    } finally {
      // 清除本地认证信息
      apiClient.clearAuth();
    }
  }

  // 刷新token
  async refreshToken(): Promise<AuthResponse> {
    const refreshToken = localStorage.getItem('refresh_token');
    
    if (!refreshToken) {
      throw new Error('No refresh token available');
    }

    const response = await apiClient.post<AuthResponse>('/auth/refresh', {
      refresh_token: refreshToken
    });
    
    if (response.success && response.data) {
      // 更新认证信息
      apiClient.setAuth(response.data.token, response.data.refresh_token);
      return response.data;
    }
    
    throw new Error(response.message || 'Token refresh failed');
  }

  // 获取当前用户信息
  async getCurrentUser(): Promise<User> {
    const response = await apiClient.get<User>('/auth/me');
    
    if (response.success && response.data) {
      return response.data;
    }
    
    throw new Error(response.message || 'Failed to get user info');
  }

  // 更新用户信息
  async updateProfile(userData: Partial<User>): Promise<User> {
    const response = await apiClient.put<User>('/auth/profile', userData);
    
    if (response.success && response.data) {
      return response.data;
    }
    
    throw new Error(response.message || 'Failed to update profile');
  }

  // 修改密码
  async changePassword(currentPassword: string, newPassword: string): Promise<void> {
    const response = await apiClient.post('/auth/change-password', {
      current_password: currentPassword,
      new_password: newPassword
    });
    
    if (!response.success) {
      throw new Error(response.message || 'Failed to change password');
    }
  }

  // 发送密码重置邮件
  async sendPasswordResetEmail(email: string): Promise<void> {
    const response = await apiClient.post('/auth/forgot-password', { email });
    
    if (!response.success) {
      throw new Error(response.message || 'Failed to send reset email');
    }
  }

  // 重置密码
  async resetPassword(token: string, newPassword: string): Promise<void> {
    const response = await apiClient.post('/auth/reset-password', {
      token,
      new_password: newPassword
    });
    
    if (!response.success) {
      throw new Error(response.message || 'Failed to reset password');
    }
  }

  // 验证邮箱
  async verifyEmail(token: string): Promise<void> {
    const response = await apiClient.post('/auth/verify-email', { token });
    
    if (!response.success) {
      throw new Error(response.message || 'Email verification failed');
    }
  }

  // 检查是否已认证
  isAuthenticated(): boolean {
    return apiClient.isAuthenticated();
  }

  // 检查token是否即将过期（提前5分钟）
  isTokenExpiringSoon(): boolean {
    const token = localStorage.getItem('auth_token');
    if (!token) return false;

    try {
      const payload = JSON.parse(atob(token.split('.')[1]));
      const expirationTime = payload.exp * 1000; // 转换为毫秒
      const currentTime = Date.now();
      const timeUntilExpiration = expirationTime - currentTime;
      
      // 如果5分钟内过期，返回true
      return timeUntilExpiration < 5 * 60 * 1000;
    } catch (error) {
      console.error('Error checking token expiration:', error);
      return false;
    }
  }

  // 自动刷新token（在token即将过期时）
  async autoRefreshToken(): Promise<void> {
    if (this.isTokenExpiringSoon()) {
      try {
        await this.refreshToken();
        console.log('Token refreshed automatically');
      } catch (error) {
        console.error('Auto token refresh failed:', error);
        // 如果自动刷新失败，清除认证信息并重定向到登录页
        apiClient.clearAuth();
        window.location.href = '/login';
      }
    }
  }
}

// 导出单例实例
export const authService = new AuthService();
export default authService;