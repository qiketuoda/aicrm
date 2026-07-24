import apiClient from './api';

export interface BulkImportTemplateFields {
  [entityType: string]: string[];
}

export interface FieldDefinition {
  name: string;
  code: string;
  data_type: string;
  is_required: boolean;
  description?: string;
  default_value?: any;
  validation_rule?: string;
}

export interface BulkImportTemplate {
  id: number;
  name: string;
  code: string;
  entity_type: string;
  description?: string;
  field_config: FieldDefinition[];
  is_active: boolean;
  created_at: string;
  updated_at: string;
  page_path?: string;
  menu_label?: string;
  menu_icon?: string;
  component?: string;
}

export interface TemplateMetaInfo {
  [code: string]: {
    name: string;
    code: string;
    entity_type: string;
    page_path: string;
    menu_label: string;
    menu_icon: string;
    component: string;
  };
}


class BulkImportConfigService {
  /**
   * 获取批量导入模板字段配置
   */
  async getTemplateFieldsConfig(): Promise<BulkImportTemplateFields> {
    try {
      const response = await apiClient.get<BulkImportTemplateFields>(
        '/admin/bulk-import-config/template-fields'
      );
      return response.data;
    } catch (error) {
      throw new Error(`获取模板字段配置失败: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /**
   * 更新批量导入模板字段配置
   */
  async updateTemplateFieldsConfig(config: BulkImportTemplateFields): Promise<BulkImportTemplateFields> {
    try {
      const response = await apiClient.put<BulkImportTemplateFields>(
        '/admin/bulk-import-config/template-fields',
        config
      );
      return response.data;
    } catch (error) {
      throw new Error(`更新模板字段配置失败: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /**
   * 获取所有批量导入模板
   */
  async getAllTemplates(): Promise<BulkImportTemplate[]> {
    try {
      const response = await apiClient.get<BulkImportTemplate[]>(
        '/admin/bulk-import-templates'
      );
      return response.data;
    } catch (error) {
      throw new Error(`获取模板列表失败: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /**
   * 创建批量导入模板
   */
  async createTemplate(template: Omit<BulkImportTemplate, 'id' | 'created_at' | 'updated_at'>): Promise<BulkImportTemplate> {
    try {
      const response = await apiClient.post<BulkImportTemplate>(
        '/admin/bulk-import-templates',
        template
      );
      return response.data;
    } catch (error) {
      throw new Error(`创建模板失败: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /**
   * 更新批量导入模板
   */
  async updateTemplate(id: number, template: Partial<Omit<BulkImportTemplate, 'id' | 'created_at' | 'updated_at'>>): Promise<BulkImportTemplate> {
    try {
      const response = await apiClient.put<BulkImportTemplate>(
        `/admin/bulk-import-templates/${id}`,
        template
      );
      return response.data;
    } catch (error) {
      throw new Error(`更新模板失败: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /**
   * 删除批量导入模板
   */
  async deleteTemplate(id: number): Promise<void> {
    try {
      await apiClient.delete(`/admin/bulk-import-templates/${id}`);
    } catch (error) {
      throw new Error(`删除模板失败: ${error instanceof Error ? error.message : String(error)}`);
    }
  }


/**
   * 获取所有模板的元信息
   */
  async getTemplateMetaInfo(): Promise<TemplateMetaInfo> {
    try {
      const response = await apiClient.get<TemplateMetaInfo>(
        '/admin/bulk-import-templates/meta/info'
      );
      return response.data;
    } catch (error) {
      throw new Error(`获取模板元信息失败: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

}





export const bulkImportConfigService = new BulkImportConfigService();