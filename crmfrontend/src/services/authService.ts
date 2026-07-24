import apiClient from './api';
import { User } from '@/types';
import config from '@/utils/config'; // 引入配置

export interface LoginCredentials {
  username: string;
  password: string;
}

export interface LoginResponse {
  access_token: string;
  token_type: string;
}

export interface AuthResponse {
  token: string;
  user: User;
  is_admin: boolean;
}

class AuthService {
  
  /**
   * 用户登录
   * @param credentials 登录凭证
   */
  async login(credentials: LoginCredentials): Promise<AuthResponse> {
    try {
      // 使用FormData格式发送数据，以符合OAuth2PasswordRequestForm的要求
      const formData = new FormData();
      formData.append('username', credentials.username);
      formData.append('password', credentials.password);
      
      const response = await apiClient.post<LoginResponse>('/auth/login', formData, {
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      });
      
      // 根据配置的认证方式处理token存储
      let token: string = '';
      if (config.authMethod === 'localstorage') {
        // localStorage方式
        if (response.data.access_token) {
          token = response.data.access_token;
          localStorage.setItem('access_token', token);
        }
      }
      // cookie方式不需要处理，由浏览器自动管理

      // 获取当前用户信息
      const userResponse = await apiClient.get<User>('/crm/users/me');
      const user = userResponse.data;
      
      // 根据用户类型判断是否为管理员，修复判断逻辑
      const is_admin = user.userType === 'admin' || user.isAdmin === true;
      
      return {
        token: token, // cookie方式下为空字符串
        user: user,
        is_admin: is_admin
      };
    } catch (error) {
      console.error('Login error:', error);
      throw new Error('登录失败，请检查用户名和密码');
    }
  }

  /**
   * 获取当前用户信息
   */
  async getCurrentUser(): Promise<{user: User, is_admin: boolean}> {
    try {
      // 根据认证方式决定是否需要设置Authorization头
      if (config.authMethod === 'localstorage') {
        const token = localStorage.getItem('access_token');
        
        if (!token) {
          throw new Error('未找到认证信息');
        }
        
        // 设置Authorization头用于本次请求
        apiClient.defaults.headers.common['Authorization'] = `Bearer ${token}`;
      }
      // cookie方式不需要手动设置Authorization头
      
      const userResponse = await apiClient.get<User>('/crm/users/me');
      const user = userResponse.data;
      
      // 根据用户类型判断是否为管理员
      const is_admin = user.userType === 'admin' || user.isAdmin === true;
      
      return {
        user: user,
        is_admin: is_admin
      };
    } catch (error) {
      throw new Error('无法获取用户信息');
    }
  }

  /**
   * 用户登出
   */
  async logout(): Promise<void> {
    try {
      // 调用后端登出接口清理服务端状态（如cookie）
      await apiClient.post('/auth/logout');
    } catch (error) {
      console.error('Logout error:', error);
      // 即使后端调用失败，也要清理前端状态
    } finally {
       // 根据认证方式清理存储
      if (config.authMethod === 'localstorage') {
        // 清除本地存储
        localStorage.removeItem('access_token');
        localStorage.removeItem('csrf_token');
      }
      // cookie方式由服务端清理cookie，但仍需清理可能存在的localStorage残留
      // （防止切换认证方式时出现残留）
      localStorage.removeItem('access_token');
      localStorage.removeItem('csrf_token');
      
      // 清理可能存在的Authorization头
      delete apiClient.defaults.headers.common['Authorization'];
    }
  }
}

export default new AuthService();



















// import apiClient from './api';
// import { User } from '@/types';

// export interface LoginCredentials {
//   username: string;
//   password: string;
// }

// export interface LoginResponse {
//   access_token: string;
//   token_type: string;
// }

// export interface AuthResponse {
//   token: string;
//   user: User;
//   is_admin: boolean;
// }

// class AuthService {
//   /**
//    * 用户登录
//    * @param credentials 登录凭证
//    */
//   async login(credentials: LoginCredentials): Promise<AuthResponse> {
//     try {
//       // 使用FormData格式发送数据，以符合OAuth2PasswordRequestForm的要求
//       const formData = new FormData();
//       formData.append('username', credentials.username);
//       formData.append('password', credentials.password);
      
//       const response = await apiClient.post<LoginResponse>('/auth/login', formData, {
//         headers: {
//           'Content-Type': 'multipart/form-data'
//         }
//       });
      
//       const { access_token } = response.data;
      
//       // 确保token也被保存到localStorage中，以便后续API调用可以使用
//       localStorage.setItem('access_token', access_token);
      
//       // 根据调用不同API端点的成功与否来判断用户类型
//       try {
//         // 先尝试获取管理员用户信息
//         const userResponse = await apiClient.get<User>('/admin/users/me');
//         const user = userResponse.data;
        
//         return {
//           token: access_token,
//           user: user,
//           is_admin: true // 明确设置为true
//         };
//       } catch (adminError) {
//         // 如果获取管理员用户信息失败，尝试获取普通用户信息
//         const userResponse = await apiClient.get<User>('/crm/users/me');
//         const user = userResponse.data;
        
//         return {
//           token: access_token,
//           user: user,
//           is_admin: false // 明确设置为false
//         };
//       }
//     } catch (error) {
//       console.error('Login error:', error);
//       throw new Error('登录失败，请检查用户名和密码');
//     }
//   }

//   /**
//    * 获取当前用户信息
//    */
//   async getCurrentUser(): Promise<{user: User, is_admin: boolean}> {
//     try {
//       // 先尝试获取管理员用户信息
//       const adminResponse = await apiClient.get<User>('/admin/users/me');
//       return {
//         user: adminResponse.data,
//         is_admin: true // 明确设置为true
//       };
//     } catch (adminError) {
//       try {
//         // 如果不是管理员，尝试获取普通用户信息
//         const userResponse = await apiClient.get<User>('/crm/users/me');
//         return {
//           user: userResponse.data,
//           is_admin: false // 明确设置为false
//         };
//       } catch (userError) {
//         throw new Error('无法获取用户信息');
//       }
//     }
//   }

//   /**
//    * 用户登出
//    */
//   async logout(): Promise<void> {
//     try {
//       await apiClient.post('/auth/logout');
//     } catch (error) {
//       console.error('Logout error:', error);
//     } finally {
//       // 清除本地存储
//       localStorage.removeItem('access_token');
//     }
//   }
// }

// export default new AuthService();







