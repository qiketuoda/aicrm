import apiClient from './api';
import { Department, DepartmentCreate, DepartmentUpdate } from '@/types';

class DepartmentService {
  // 获取部门列表
  async getDepartments(parentId?: number): Promise<Department[]> {
    const params = parentId !== undefined ? { parent_id: parentId } : {};
    const response = await apiClient.get<Department[]>('/admin/departments', { params });
    return response.data;
  }

  // 获取部门树结构
  async getDepartmentTree(): Promise<Department[]> {
    const response = await apiClient.get<Department[]>('/admin/departments/tree');
    return response.data;
  }

  // 获取部门详情
  async getDepartment(id: number): Promise<Department> {
    const response = await apiClient.get<Department>(`/admin/departments/${id}`);
    return response.data;
  }

  // 创建部门
  async createDepartment(department: DepartmentCreate): Promise<Department> {
    const response = await apiClient.post<Department>('/admin/departments', department);
    return response.data;
  }

  // 更新部门
  async updateDepartment(id: number, department: DepartmentUpdate): Promise<Department> {
    const response = await apiClient.put<Department>(`/admin/departments/${id}`, department);
    return response.data;
  }

  // 删除部门
  async deleteDepartment(id: number): Promise<void> {
    await apiClient.delete(`/admin/departments/${id}`);
  }
}

export default new DepartmentService();