// # 批量上传核心服务
// 利用现有的apiClient和映射函数
import apiClient  from './api';
import { autoMapFrontendToBackend } from '@/utils/mapping';
// import config from '@/utils/config';
import { EntityProcessor, BatchImportOptions, BatchImportResult } from './entityProcessors';
import * as XLSX from 'xlsx';

interface ProcessedData {
  validData: any[];
  errors: Array<{row: number, field: string, message: string}>;
}

interface ValidationResult {
  isValid: boolean;
  totalCount: number;
  validCount: number;
  invalidCount: number;
  errors: Array<{row: number, field: string, message: string}>;
  data: any[];
}

class BatchImportService {
  private processorRegistry: Map<string, EntityProcessor> = new Map();

  registerProcessor(entityType: string, processor: EntityProcessor) {
    this.processorRegistry.set(entityType, processor);
  }

  getProcessor(entityType: string): EntityProcessor | undefined {
    return this.processorRegistry.get(entityType);
  }

  async import<T>(
    entityType: string,
    file: File,
    options: BatchImportOptions = {}
  ): Promise<BatchImportResult<T>> {
    try {
      // 如果是仅验证模式，则调用后端验证接口
      if (options.validateOnly) {
        return await this.validateWithBackend<T>(entityType, file);
      }

      // 否则执行完整的导入流程
      // 1. 解析文件
      const rawData = await this.parseFile(file);
      
      // 2. 获取处理器
      const processor = this.getProcessor(entityType);
      if (!processor) {
        throw new Error(`未找到实体类型 "${entityType}" 的处理器`);
      }

      // 3. 预处理数据
      const processedData = await this.preprocessData(rawData, processor);
      
      // 4. 验证数据
      const validationResult = await this.validateData(
        processedData.validData, 
        entityType, 
        processor
      );
      
      if (!validationResult.isValid && !options.skipErrors) {
        return {
          successCount: 0,
          failCount: processedData.validData.length,
          totalCount: processedData.validData.length,
          errors: validationResult.errors,
          data: []
        };
      }

      // 5. 转换数据格式
      const transformedData = this.transformData(
        processedData.validData, 
        entityType, 
        processor
      );

      // 6. 执行上传
      // 使用处理器或默认方式上传
      if (processor.import) {
        return await processor.import(transformedData, options);
      } else {
        return await this.defaultImport(entityType, transformedData, options);
      }
    } catch (error) {
      throw new Error(`批量上传失败: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /**
   * 使用后端API进行数据验证
   */
  private async validateWithBackend<T>(entityType: string, file: File): Promise<BatchImportResult<T>> {
    const formData = new FormData();
    formData.append('file', file);

    try {
      const response = await apiClient.post<ValidationResult>(
        `/crm/bulk-import/validate/${entityType}`,
        formData,
        {
          headers: {
            'Content-Type': 'multipart/form-data'
          }
        }
      );

      return {
        successCount: response.data.validCount,
        failCount: response.data.invalidCount,
        totalCount: response.data.totalCount,
        errors: response.data.errors.map(error => ({
          row: error.row,
          field: error.field,
          message: error.message
        })),
        data: response.data.data
      };
    } catch (error: any) {
      throw new Error(`验证失败: ${error.response?.data?.detail || error.message}`);
    }
  }

  /**
   * 使用后端API进行数据导入
   */
  private async importWithBackend<T>(
    entityType: string, 
    file: File, 
    options: BatchImportOptions
  ): Promise<BatchImportResult<T>> {
    const formData = new FormData();
    formData.append('file', file);

    try {
      const response = await apiClient.post<BatchImportResult<T>>(
        `/crm/bulk-import/import/${entityType}?skip_errors=${options.skipErrors ? 'true' : 'false'}`,
        formData,
        {
          headers: {
            'Content-Type': 'multipart/form-data'
          }
        }
      );

      return response.data;
    } catch (error: any) {
      throw new Error(`导入失败: ${error.response?.data?.detail || error.message}`);
    }
  }

  private async parseFile(file: File): Promise<any[]> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      
      reader.onload = (e) => {
        try {
          const data = e.target?.result;
          if (!data) {
            reject(new Error('文件读取失败'));
            return;
          }
          
          if (file.name.endsWith('.csv')) {
            // 解析CSV文件
            const text = data as string;
            const lines = text.split('\n');
            const headers = lines[0].split(',').map(h => h.trim().replace(/^"|"$/g, ''));
            const result = [];
            
            for (let i = 1; i < lines.length; i++) {
              if (lines[i].trim() === '') continue;
              
              const values = lines[i].split(',').map(v => v.trim().replace(/^"|"$/g, ''));
              const row: any = {};
              
              headers.forEach((header, index) => {
                row[header] = values[index] || '';
              });
              
              result.push(row);
            }
            
            resolve(result);
          } else if (file.name.endsWith('.xlsx') || file.name.endsWith('.xls')) {
            // 使用xlsx库解析Excel文件
            const workbook = XLSX.read(data, { type: 'array' });
            const firstSheetName = workbook.SheetNames[0];
            const worksheet = workbook.Sheets[firstSheetName];
            const jsonData: any[][] = XLSX.utils.sheet_to_json(worksheet, { header: 1 });
            
            if (jsonData.length < 2) {
              reject(new Error('Excel文件为空或没有数据'));
              return;
            }
            
            const headers = jsonData[0];
            const result = [];
            
            for (let i = 1; i < jsonData.length; i++) {
              const row: any = {};
              headers.forEach((header: any, index: number) => {
                row[header] = jsonData[i][index] || '';
              });
              result.push(row);
            }
            
            resolve(result);
          } else {
            reject(new Error('不支持的文件格式'));
          }
        } catch (error) {
          reject(error);
        }
      };
      
      reader.onerror = () => {
        reject(new Error('文件读取错误'));
      };
      
      if (file.name.endsWith('.csv')) {
        reader.readAsText(file);
      } else {
        reader.readAsArrayBuffer(file);
      }
    });
  }

  private async preprocessData(rawData: any[], processor: EntityProcessor): Promise<ProcessedData> {
    // 应用处理器的预处理逻辑
    if (processor.parse) {
      return { 
        validData: processor.parse(rawData), 
        errors: [] 
      };
    }
    return { validData: rawData, errors: [] };
  }

  private async validateData(data: any[], _entityType: string, processor: EntityProcessor) {
    // 使用处理器的验证规则
    if (processor.validate) {
      return await processor.validate(data);
    }
    // 默认验证逻辑
    return { isValid: true, errors: [] };
  }

  private transformData(data: any[], entityType: string, _processor: EntityProcessor): any[] {
    // 使用现有的映射函数
    return data.map(item => autoMapFrontendToBackend(item, entityType));
  }

  private async defaultImport<T>(
    entityType: string, 
    data: T[], 
    options: BatchImportOptions
  ): Promise<BatchImportResult<T>> {
    // 默认上传逻辑，通过API调用
    try {
      // 发送JSON数据到后端
      const response = await apiClient.post<BatchImportResult<T>>(
        `/crm/bulk-import/import/${entityType}?skip_errors=${options.skipErrors ? 'true' : 'false'}`,
        { data },
        {
          headers: {
            'Content-Type': 'application/json'
          }
        }
      );

      return response.data;
    } catch (error: any) {
      throw new Error(`导入失败: ${error.response?.data?.detail || error.message}`);
    }
  }

  /**
   * 下载指定实体类型的导入模板
   * @param entityType 实体类型
   * @param formatType 模板格式: 'excel' | 'csv'
   */
  async downloadTemplate(entityType: string, formatType: 'excel' | 'csv' = 'excel'): Promise<void> {
    try {
      // 使用fetch API来处理文件下载，支持格式参数
      const response = await fetch(
        `/api/v1/crm/bulk-import/template/${entityType}?format_type=${formatType}`,
        {
          method: 'GET',
          headers: {
            // 如果需要认证头，从store或localStorage获取
            // 'Authorization': `Bearer ${token}`,
          },
        }
      );

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const blob = await response.blob();
      const disposition = response.headers.get('Content-Disposition');
      let filename = `${entityType}_template.${formatType}`;
      
      if (disposition && disposition.indexOf('filename=') !== -1) {
        filename = disposition.split('filename=')[1].replace(/"/g, '');
      }

      // 创建下载链接
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', filename);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error('下载模板失败:', error);
      throw new Error(`下载模板失败: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
}

export const batchImportService = new BatchImportService();