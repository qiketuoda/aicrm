import { EntityProcessor, ValidationResult, BatchImportResult, BatchImportOptions } from '.';
import { Customer } from '@/types';
import config from '@/utils/config';


export class CustomerProcessor implements EntityProcessor<Customer> {
  getFieldMapping(): Record<string, string | ((value: any) => any)> {
    return {
      '客户名称': 'customerName',
      '客户类型': (value: string) => {
        if (value === '企业') return 'company';
        if (value === '个人') return 'individual';
        return value;
      },
      '行业': 'industry',
      '公司规模': 'companySize',
      '年收入': (value: string) => value ? parseFloat(value) : undefined,
      '网站': 'website',
      '电话': 'phone',
      '传真': 'fax',
      '地址': 'address',
      '城市': 'city',
      '省份': 'state',
      '国家': 'country',
      '邮编': 'zipcode',
      '备注': 'notes'
    };
  }

  getValidationRules() {
    return [
      {
        field: 'customerName',
        validator: (value: string) => !!value && value.trim().length > 0,
        message: '客户名称不能为空'
      },
      {
        field: 'customerType',
        validator: (value: string) => ['company', 'individual'].includes(value),
        message: '客户类型必须是 company 或 individual'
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

  async validate(data: Customer[]): Promise<ValidationResult> {
    const errors: ValidationResult['errors'] = [];
    
    // 检查必填字段
    for (let i = 0; i < data.length; i++) {
      const customer = data[i];
      if (!customer.customerName || customer.customerName.trim() === '') {
        errors.push({
          row: i + 2,
          field: 'customerName',
          message: '客户名称不能为空'
        });
      }
      
      if (customer.customerType && !['company', 'individual'].includes(customer.customerType)) {
        errors.push({
          row: i + 2,
          field: 'customerType',
          message: '客户类型必须是 company 或 individual'
        });
      }
    }
    
    return {
      isValid: errors.filter(e => e.level !== 'warning').length === 0,
      errors
    };
  }

  async import(data: Customer[], _options?: BatchImportOptions): Promise<BatchImportResult<Customer>> {
    // 集成现有的customerService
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
        console.warn('CustomerProcessor.import方法被调用，但实际上应该使用BatchImportService中的方法');
        
        // 模拟API调用
        const results = [];
        let successCount = 0;
        let failCount = 0;
        const errors = [];
        
        for (let i = 0; i < data.length; i++) {
          try {
            // 这里应该调用真实的customerService.createCustomer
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
        throw new Error(`批量导入客户失败: ${error instanceof Error ? error.message : String(error)}`);
      }
    }
  }
}