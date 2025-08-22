// 认证状态管理 (MVVM中的ViewModel)

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { User, LoginRequest, RegisterRequest, AuthResponse } from '../types/api';
import { authService } from '../services/authService';

interface AuthState {
  // 状态
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;
  
  // 操作
  login: (credentials: LoginRequest) => Promise<void>;
  register: (userData: RegisterRequest) => Promise<void>;
  logout: () => Promise<void>;
  refreshToken: () => Promise<void>;
  getCurrentUser: () => Promise<void>;
  updateProfile: (userData: Partial<User>) => Promise<void>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  clearError: () => void;
  setLoading: (loading: boolean) => void;
  
  // 自动刷新token
  initAutoRefresh: () => void;
  checkTokenExpiration: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      // 初始状态
      user: null,
      token: null,
      isAuthenticated: false,
      isLoading: false,
      error: null,

      // 登录
      login: async (credentials: LoginRequest) => {
        set({ isLoading: true, error: null });
        
        try {
          const authResponse: AuthResponse = await authService.login(credentials);
          
          set({
            user: authResponse.user,
            token: authResponse.token,
            isAuthenticated: true,
            isLoading: false,
            error: null
          });
          
          // 启动自动刷新token
          get().initAutoRefresh();
          
        } catch (error: any) {
          set({
            user: null,
            token: null,
            isAuthenticated: false,
            isLoading: false,
            error: error.message || 'Login failed'
          });
          throw error;
        }
      },

      // 注册
      register: async (userData: RegisterRequest) => {
        set({ isLoading: true, error: null });
        
        try {
          const authResponse: AuthResponse = await authService.register(userData);
          
          set({
            user: authResponse.user,
            token: authResponse.token,
            isAuthenticated: true,
            isLoading: false,
            error: null
          });
          
          // 启动自动刷新token
          get().initAutoRefresh();
          
        } catch (error: any) {
          set({
            user: null,
            token: null,
            isAuthenticated: false,
            isLoading: false,
            error: error.message || 'Registration failed'
          });
          throw error;
        }
      },

      // 登出
      logout: async () => {
        set({ isLoading: true });
        
        try {
          await authService.logout();
        } catch (error) {
          console.error('Logout error:', error);
        } finally {
          set({
            user: null,
            token: null,
            isAuthenticated: false,
            isLoading: false,
            error: null
          });
        }
      },

      // 刷新token
      refreshToken: async () => {
        try {
          const authResponse: AuthResponse = await authService.refreshToken();
          
          set({
            user: authResponse.user,
            token: authResponse.token,
            isAuthenticated: true,
            error: null
          });
          
        } catch (error: any) {
          // 刷新失败，清除认证状态
          set({
            user: null,
            token: null,
            isAuthenticated: false,
            error: error.message || 'Token refresh failed'
          });
          throw error;
        }
      },

      // 获取当前用户信息
      getCurrentUser: async () => {
        set({ isLoading: true, error: null });
        
        try {
          const user = await authService.getCurrentUser();
          
          set({
            user,
            isLoading: false,
            error: null
          });
          
        } catch (error: any) {
          set({
            isLoading: false,
            error: error.message || 'Failed to get user info'
          });
          
          // 如果获取用户信息失败，可能是token无效
          if (error.status === 401) {
            get().logout();
          }
          
          throw error;
        }
      },

      // 更新用户资料
      updateProfile: async (userData: Partial<User>) => {
        set({ isLoading: true, error: null });
        
        try {
          const updatedUser = await authService.updateProfile(userData);
          
          set({
            user: updatedUser,
            isLoading: false,
            error: null
          });
          
        } catch (error: any) {
          set({
            isLoading: false,
            error: error.message || 'Failed to update profile'
          });
          throw error;
        }
      },

      // 修改密码
      changePassword: async (currentPassword: string, newPassword: string) => {
        set({ isLoading: true, error: null });
        
        try {
          await authService.changePassword(currentPassword, newPassword);
          
          set({
            isLoading: false,
            error: null
          });
          
        } catch (error: any) {
          set({
            isLoading: false,
            error: error.message || 'Failed to change password'
          });
          throw error;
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

      // 初始化自动刷新token
      initAutoRefresh: () => {
        const checkAndRefresh = async () => {
          if (get().isAuthenticated && authService.isTokenExpiringSoon()) {
            try {
              await get().refreshToken();
            } catch (error) {
              console.error('Auto refresh failed:', error);
              get().logout();
            }
          }
        };

        // 每5分钟检查一次token状态
        setInterval(checkAndRefresh, 5 * 60 * 1000);
        
        // 页面获得焦点时检查
        window.addEventListener('focus', checkAndRefresh);
        
        // 立即检查一次
        checkAndRefresh();
      },

      // 检查token过期状态
      checkTokenExpiration: () => {
        if (get().isAuthenticated && authService.isTokenExpiringSoon()) {
          get().refreshToken().catch(() => {
            get().logout();
          });
        }
      }
    }),
    {
      name: 'auth-storage',
      partialize: (state) => ({
        user: state.user,
        token: state.token,
        isAuthenticated: state.isAuthenticated
      })
    }
  )
);

// 初始化时检查认证状态
if (typeof window !== 'undefined') {
  const store = useAuthStore.getState();
  
  // 如果有保存的认证信息，但服务未认证，同步状态
  if (store.isAuthenticated && !authService.isAuthenticated()) {
    store.logout();
  } else if (store.isAuthenticated) {
    // 启动自动刷新
    store.initAutoRefresh();
    
    // 获取最新用户信息
    store.getCurrentUser().catch(() => {
      store.logout();
    });
  }
}