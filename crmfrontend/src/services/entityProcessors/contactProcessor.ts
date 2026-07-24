import { EntityProcessor, ValidationResult, BatchImportResult, BatchImportOptions } from '.';
import { Contact } from '@/types';
import config from '@/utils/config';


export class ContactProcessor implements EntityProcessor<Contact> {
  getFieldMapping(): Record<string, string | ((value: any) => any)> {
    return {
      '姓名': 'name',
      '邮箱': 'email',
      '电话': 'phone',
      '手机': 'mobile',
      '职位': 'jobTitle',
      '部门': 'department',
      '生日': 'birthday',
      '备注': 'notes',
      '主要联系人': (value: string) => {
        if (value === '是') return true;
        if (value === '否') return false;
        return Boolean(value);
      },
      '客户ID': 'customerId'
    };
  }

  getValidationRules() {
    return [
      {
        field: 'name',
        validator: (value: string) => !!value && value.trim().length > 0,
        message: '联系人姓名不能为空'
      },
      {
        field: 'customerId',
        validator: (value: number) => !!value && Number.isInteger(value) && value > 0,
        message: '客户ID必须是有效的正整数'
      },
      {
        field: 'email',
        validator: (value: string) => {
          if (!value) return true; // 可选字段
          return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
        },
        message: '邮箱格式不正确'
      },
      {
        field: 'phone',
        validator: (value: string) => {
          if (!value) return true; // 可选字段
          return /^[\d\-\(\)\+\s]+$/.test(value);
        },
        message: '电话号码格式不正确'
      }
    ];
  }

  async validate(data: Contact[]): Promise<ValidationResult> {
    const errors: ValidationResult['errors'] = [];
    
    // 检查必填字段
    for (let i = 0; i < data.length; i++) {
      const contact = data[i];
      if (!contact.name || contact.name.trim() === '') {
        errors.push({
          row: i + 2,
          field: 'name',
          message: '联系人姓名不能为空'
        });
      }
      
      if (!contact.customerId || !Number.isInteger(contact.customerId) || contact.customerId <= 0) {
        errors.push({
          row: i + 2,
          field: 'customerId',
          message: '客户ID必须是有效的正整数'
        });
      }
    }
    
    return {
      isValid: errors.filter(e => e.level !== 'warning').length === 0,
      errors
    };
  }

  async import(data: Contact[], _options?: BatchImportOptions): Promise<BatchImportResult<Contact>> {
    // 集成现有的contactService
    // 这里可以直接使用演示数据服务或真实API服务
    // 根据配置决定使用哪种服务
    
    const useDemo = config.useDemoData;
    if (useDemo) {
      // 使用演示数据服务
      // 这里可以模拟导入过程
      return {
        successCount: data.length,
        failCount: 0,
        totalCount: data.length,
        errors: [],
        data
      };
    } else {
      // 使用后端批量导入API
      try {
        // 注意：在这种情况下，我们应该直接传递文件而不是已解析的数据
        // 因为我们已经在BatchImportService中实现了这个功能，这里只是一个示例
        console.warn('ContactProcessor.import方法被调用，但实际上应该使用BatchImportService中的方法');
        
        // 模拟API调用
        const results = [];
        let successCount = 0;
        let failCount = 0;
        const errors = [];
        
        for (let i = 0; i < data.length; i++) {
          try {
            // 这里应该调用真实的contactService.createContact
            // 为演示目的，我们模拟API调用
            await new Promise(resolve => setTimeout(resolve, 100)); // 模拟网络延迟
            results.push(data[i]);
            successCount++;
          } catch (error) {
            failCount++;
            errors.push({
              row: i + 2,
              field: '',
              message: error instanceof Error ? error.message : String(error)
            });
          }
        }
        
        return {
          successCount,
          failCount,
          totalCount: data.length,
          errors,
          data: results
        };
      } catch (error) {
        throw new Error(`批量导入联系人失败: ${error instanceof Error ? error.message : String(error)}`);
      }
    }
  }
}