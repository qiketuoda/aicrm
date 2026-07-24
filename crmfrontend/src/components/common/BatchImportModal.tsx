import React, { useState } from 'react';
import {
  Modal,
  Upload,
  Button,
  message,
  Table,
  Alert,
  Select,
  Row,
  Col
} from 'antd';
import { DownloadOutlined,UploadOutlined, FileExcelOutlined } from '@ant-design/icons';
import { batchImportService } from '@/services/batchImportService';
import type { UploadProps } from 'antd';
import { generateCustomerTemplate,
  generateContactTemplate,
  generateContractTemplate,
  generateProductTemplate,
  generateOpportunityTemplate,
  generateUserTemplate
} from '@/utils/batchImportHelpers';
import apiClient from '@/services/api';
import config from '@/utils/config';
// import {autoMapFrontendToBackend} from '@/utils/mapping'

// 动态导入 xlsx 库以减小初始包大小
const importXlsx = () => import('xlsx');


interface BatchImportModalProps {
  visible: boolean;
  onCancel: () => void;
  onSuccess: () => void;
  entityType: string;
  title: string;
}

interface ImportError {
  row: number;
  field: string;
  message: string;
  level?: 'error' | 'warning';
}


const { Option } = Select;

const BatchImportModal: React.FC<BatchImportModalProps> = ({
  visible,
  onCancel,
  onSuccess,
  entityType,
  title
}) => {
  const [file, setFile] = useState<File | null>(null);
  const [importing, setImporting] = useState(false);
  const [validationResult, setValidationResult] = useState<any>(null);
  const [errors, setErrors] = useState<ImportError[]>([]);
  const [exportFormat, setExportFormat] = useState<'csv' | 'xlsx'>('csv');

  
  const beforeUpload: UploadProps['beforeUpload'] = (file) => {
    const isCSV = file.type === 'text/csv' || file.name.endsWith('.csv');
    const isExcel = file.type === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' 
      || file.name.endsWith('.xlsx') 
      || file.type === 'application/vnd.ms-excel' 
      || file.name.endsWith('.xls');
    
    if (!isCSV && !isExcel) {
      message.error('只能上传CSV或Excel文件!');
      return false;
    }
    
    const isLt10M = file.size / 1024 / 1024 < 10;
    if (!isLt10M) {
      message.error('文件大小不能超过10MB!');
      return false;
    }
    
    setFile(file);
    return false;
  };
  
  // 解析Excel文件
  const parseExcelFile = async (file: File): Promise<any[]> => {
    try {
      // 动态导入 xlsx 库
      const XLSX = await importXlsx();
      
      const data = await file.arrayBuffer();
      const workbook = XLSX.read(data, { type: 'array' });
      
      // 获取第一个工作表
      const firstSheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[firstSheetName];
      
      // 将工作表转换为JSON
      const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1 });
      
      if (jsonData.length === 0) {
        throw new Error('Excel文件为空');
      }
      
      // 获取标题行
      const headers = jsonData[0] as string[];
      const result = [];
      
      // 解析数据行
      for (let i = 1; i < jsonData.length; i++) {
        const row: any = {};
        const rowData = jsonData[i] as any[];
        
        headers.forEach((header, index) => {
          row[header] = rowData[index] !== undefined ? String(rowData[index]) : '';
        });
        
        result.push(row);
      }
      
      return result;
    } catch (error) {
      console.error('解析Excel文件失败:', error);
      throw new Error(`解析Excel文件失败: ${error instanceof Error ? error.message : '未知错误'}`);
    }
  };
  
  // 解析CSV文件
  const parseCsvFile = async (file: File): Promise<any[]> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      
      reader.onload = (e) => {
        try {
          const data = e.target?.result;
          if (!data) {
            reject(new Error('文件读取失败'));
            return;
          }
          
          // 解析CSV文件
          const text = data as string;
          const lines = text.split('\n').filter(line => line.trim() !== '');
          if (lines.length === 0) {
            reject(new Error('CSV文件为空'));
            return;
          }
          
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
        } catch (error) {
          reject(error);
        }
      };
      
      reader.onerror = () => {
        reject(new Error('文件读取错误'));
      };
      
      reader.readAsText(file, 'utf-8');
    });
  };
  
  // 字段映射：中文字段名 -> 前端驼峰命名字段
  const mapChineseToCamelCase = (data: any[]): any[] => {
    // 使用配置文件中的字段映射
    const fieldMap = config.batchImportFieldMap;

    return data.map(row => {
      const mappedRow: any = {};
      for (const [key, value] of Object.entries(row)) {
        // 查找映射关系
        let mappedKey = fieldMap[key] || key;
        
        // 处理带星号的字段
        if (mappedKey.includes('*')) {
          mappedKey = mappedKey.replace('*', '');
        }
        
        // 特殊处理：整体规模 -> totalSize
        if (mappedKey === '整体规模') {
          mappedKey = 'totalSize';
        }
        
        mappedRow[mappedKey] = value;
      }
      return mappedRow;
    });
  };

  // 解析上传的文件（CSV或Excel）
  const parseUploadedFile = async (file: File): Promise<any[]> => {
    let parsedData;
    if (file.name.endsWith('.xlsx') || file.name.endsWith('.xls')) {
      parsedData = await parseExcelFile(file);
    } else {
      parsedData = await parseCsvFile(file);
    }
    
    // 添加字段映射：将中文字段名映射到前端驼峰命名字段
    const mappedData = mapChineseToCamelCase(parsedData);
    console.log('字段映射后的数据:', mappedData);
    
    return mappedData;
  };
  
  const convertCsvToExcel = async (csvContent: string, fileName: string) => {
    try {
      // 动态导入 xlsx 库
      const XLSX = await importXlsx();
      
      // 解析CSV内容
      const lines = csvContent.split('\n').filter(line => line.trim() !== '');
      if (lines.length === 0) {
        throw new Error('CSV内容为空');
      }
      
      // 解析标题行
      const headers = lines[0].split(',').map(header => header.trim().replace(/^"|"$/g, ''));
      
      // 创建工作表数据
      const worksheetData = [headers];
      
      // 解析数据行
      for (let i = 1; i < lines.length; i++) {
        const values = lines[i].split(',').map(value => value.trim().replace(/^"|"$/g, ''));
        worksheetData.push(values);
      }
      
      // 创建工作簿和工作表
      const worksheet = XLSX.utils.aoa_to_sheet(worksheetData);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Template');
      
      // 导出为Excel文件
      XLSX.writeFile(workbook, fileName);
      
      return true;
    } catch (error) {
      console.error('Excel导出失败:', error);
      return false;
    }
  };
  
  const downloadTemplate = async () => {
    try {
      // 首先尝试从后端下载模板
      const formatType = exportFormat === 'xlsx' ? 'excel' : 'csv';
      try {
        const response = await apiClient.get(
          `/crm/bulk-import/template/${entityType}?format_type=${formatType}`,
          {
            responseType: 'blob'
          }
        );
        
        const blob = new Blob([response.data], { 
          type: exportFormat === 'xlsx' 
            ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
            : 'text/csv;charset=utf-8;'
        });

        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.setAttribute('href', url);
        link.setAttribute('download', `${entityType}_template.${exportFormat}`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        message.success('模板下载成功');
        return;
      } catch (apiError) {
        // 如果后端不可用，则使用原有的本地模板生成功能
        console.warn('后端模板下载失败，使用本地模板生成:', apiError);
      }
      
      // 本地模板生成逻辑
      let templateContent = '';
      
      // 根据实体类型生成相应模板
      switch (entityType) {
        case 'customer':
          templateContent = await generateCustomerTemplate();
          break;
        case 'contact':
          templateContent = await generateContactTemplate();
          break;
        case 'contract':
          templateContent = await generateContractTemplate();
          break;
        case 'product':
          templateContent = await generateProductTemplate();
          break;
        case 'opportunity':
          templateContent = await generateOpportunityTemplate();
          break;
        case 'user':
          templateContent = await generateUserTemplate();
          break;
        default:
          templateContent = await generateCustomerTemplate();
      }

      if (exportFormat === 'xlsx') {
        // 转换为Excel格式
        const success = await convertCsvToExcel(templateContent, `${entityType}_template.xlsx`);
        if (success) {
          message.success('Excel模板下载成功');
        } else {
          message.error('Excel模板导出失败，请重试');
        }
      } else {
        // 添加UTF-8 BOM头
        const bom = '\uFEFF';
        const csvContent = bom + templateContent;

        const blob = new Blob([csvContent], { 
          type: 'text/csv;charset=utf-8;' 
        });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.setAttribute('href', url);
        link.setAttribute('download', `${entityType}_template.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        message.success('模板下载成功');
      }
    } catch (error) {
      console.error('模板下载失败:', error);
      message.error('模板下载失败，请重试');
    }
  };
  
  const handleImport = async () => {
    if (!file) {
      message.warning('请先选择文件');
      return;
    }
    
    setImporting(true);
    try {
      // 检查是否是Excel文件，如果是则直接上传文件
      if (file.name.endsWith('.xlsx') || file.name.endsWith('.xls')) {
        // 对于Excel文件，使用原有的上传方式
        try {
          const formData = new FormData();
          formData.append('file', file);
          
          const response = await apiClient.post(
            `/crm/bulk-import/validate/${entityType}`,
            formData,
            {
              headers: {
                'Content-Type': 'multipart/form-data'
              }
            }
          );
          
          const result = response.data;
          setValidationResult(result);
          setErrors(result.errors || []);
          
          if (result.errors && result.errors.length > 0) {
            const hasErrors = result.errors.some((err: ImportError) => err.level !== 'warning');
            if (hasErrors) {
              message.warning('数据验证发现问题，请检查后重新导入');
            } else {
              message.success('数据验证通过，无严重错误');
            }
          } else {
            message.success('数据验证通过');
          }
        } catch (apiError) {
          // 如果后端API验证失败，则回退到原有验证方式
          console.warn('后端验证失败，使用本地验证:', apiError);
          const result = await batchImportService.import(entityType, file, { validateOnly: true });
          setValidationResult(result);
          setErrors(result.errors || []);
          
          if (result.errors && result.errors.length > 0) {
            const hasErrors = result.errors.some((err: ImportError) => err.level !== 'warning');
            if (hasErrors) {
              message.warning('数据验证发现问题，请检查后重新导入');
            } else {
              message.success('数据验证通过，无严重错误');
            }
          } else {
            message.success('数据验证通过');
          }
        }
      } else {
        // 对于CSV文件，我们先在前端解析，然后发送到后端
        try {
          const parsedData = await parseUploadedFile(file);
          
          // 添加调试信息
          console.log('CSV解析后的数据:', parsedData);
          
          // 使用autoMapFrontendToBackend函数进行字段映射
          // 注意：CSV文件解析后的数据已经是下划线命名字段，不需要再次转换
          // 所以这里直接使用CSV解析后的数据
          const mappedData = parsedData;
          console.log('字段映射后的数据:', mappedData);
          console.log('准备发送到后端的数据:', { data: mappedData });
          
          // 使用后端API进行验证
          try {
            console.log('开始调用验证接口:', `/crm/bulk-import/validate-json/${entityType}`);
            const response = await apiClient.post(
              `/crm/bulk-import/validate-json/${entityType}`,
              { data: mappedData },
              {
                headers: {
                  'Content-Type': 'application/json'
                }
              }
            );
            console.log('验证接口响应:', response.data);
            
            const result = response.data;
            setValidationResult(result);
            setErrors(result.errors || []);
            
            if (result.errors && result.errors.length > 0) {
              const hasErrors = result.errors.some((err: ImportError) => err.level !== 'warning');
              if (hasErrors) {
                message.warning('数据验证发现问题，请检查后重新导入');
              } else {
                message.success('数据验证通过，无严重错误');
              }
            } else {
              message.success('数据验证通过');
            }
          } catch (apiError) {
            // 如果后端API验证失败，则使用本地验证逻辑
            console.warn('后端验证失败，使用本地验证:', apiError);
            
            // 简单的本地验证：检查必填字段
            const errors: ImportError[] = [];
            let validCount = 0;
            
            // 获取实际的表头
            const actualHeaders = parsedData.length > 0 ? Object.keys(parsedData[0]) : [];
            console.log('实际表头:', actualHeaders);
            
            parsedData.forEach((row: any, index: number) => {
              const rowErrors: string[] = [];
              
              // 检查客户必填字段
              if (entityType === 'customer' || entityType === 'customers') {
                // 尝试匹配各种可能的字段名
                let customerNameFound = false;
                let customerTypeFound = false;
                // let totalSizeFound = false;
                let addressFound = false;
                let assignedToFound = false;
                
                // 检查客户名称
                for (const key of Object.keys(row)) {
                  if (key.includes('客户名称') || key.includes('名称')) {
                    if (row[key] && row[key].trim() !== '') {
                      customerNameFound = true;
                    }
                    break;
                  }
                }
                
                // 检查客户类型
                for (const key of Object.keys(row)) {
                  if (key.includes('客户类型') || key.includes('类型')) {
                    if (row[key] && row[key].trim() !== '') {
                      customerTypeFound = true;
                    }
                    break;
                  }
                }
                
                // 检查整体规模
                // for (const key of Object.keys(row)) {
                //   if (key.includes('整体规模') || key.includes('规模')) {
                //     if (row[key] && row[key].trim() !== '') {
                //       totalSizeFound = true;
                //     }
                //     break;
                //   }
                // }
                
                // 检查客户地址
                for (const key of Object.keys(row)) {
                  if (key.includes('客户地址') || key.includes('地址')) {
                    if (row[key] && row[key].trim() !== '') {
                      addressFound = true;
                    }
                    break;
                  }
                }
                
                // 检查业务负责人
                for (const key of Object.keys(row)) {
                  if (key.includes('业务负责人') || key.includes('负责人') || key.includes('归属人')) {
                    if (row[key] && row[key].trim() !== '') {
                      assignedToFound = true;
                    }
                    break;
                  }
                }
                
                if (!customerNameFound) {
                  rowErrors.push('客户名称是必填字段');
                }
                if (!customerTypeFound) {
                  rowErrors.push('客户类型是必填字段');
                }
                // if (!totalSizeFound) {
                //   rowErrors.push('整体规模是必填字段');
                // }
                if (!addressFound) {
                  rowErrors.push('客户地址是必填字段');
                }
                if (!assignedToFound) {
                  rowErrors.push('业务负责人是必填字段');
                }
              }
              
              if (rowErrors.length > 0) {
                errors.push({
                  row: index + 2, // 行号从2开始（1是表头）
                  field: 'field_mismatch',
                  message: rowErrors.join('; '),
                  level: 'error'
                });
              } else {
                validCount++;
              }
            });
            
            const result = {
              successCount: validCount,
              failCount: errors.length,
              totalCount: parsedData.length,
              errors: errors,
              data: parsedData
            };
            
            setValidationResult(result);
            setErrors(errors);
            
            if (errors.length > 0) {
              message.warning('数据验证发现问题，请检查后重新导入');
            } else {
              message.success('数据验证通过');
            }
          }
        } catch (parseError) {
          message.error('文件解析失败: ' + (parseError as Error).message);
        }
      }
    } catch (error) {
      message.error('验证失败: ' + (error as Error).message);
    } finally {
      setImporting(false);
    }
  };
  
  const handleConfirmImport = async () => {
    if (!file) return;
    
    setImporting(true);
    try {
      // 检查是否是Excel文件，如果是则直接上传文件
      if (file.name.endsWith('.xlsx') || file.name.endsWith('.xls')) {
        // 对于Excel文件，使用原有的上传方式
        try {
          const formData = new FormData();
          formData.append('file', file);
          
          const response = await apiClient.post(
            `/crm/bulk-import/import/${entityType}`,
            formData,
            {
              headers: {
                'Content-Type': 'multipart/form-data'
              }
            }
          );
          
          const result = response.data;
          
          if (result.failCount > 0) {
            message.warning(`导入完成: 成功${result.successCount}条，失败${result.failCount}条`);
          } else {
            message.success(`导入成功: 共导入${result.successCount}条记录`);
          }
          
          onSuccess();
          handleCancel();
        } catch (apiError) {
          // 如果后端API导入失败，则回退到原有导入方式
          console.warn('后端导入失败，使用本地导入:', apiError);
          const result = await batchImportService.import(entityType, file);
          
          if (result.failCount > 0) {
            message.warning(`导入完成: 成功${result.successCount}条，失败${result.failCount}条`);
          } else {
            message.success(`导入成功: 共导入${result.successCount}条记录`);
          }
          
          onSuccess();
          handleCancel();
        }
      } else {
          // 对于CSV文件，我们先在前端解析，然后发送到后端
          try {
            const parsedData = await parseUploadedFile(file);
            
            // 注意：CSV文件解析后的数据已经是下划线命名字段，不需要再次转换
            const mappedData = parsedData;
            console.log('字段映射后的数据:', mappedData);
            console.log('准备发送到后端的数据:', { data: mappedData });
            
            // 使用后端API进行导入
            try {
              const response = await apiClient.post(
                `/crm/bulk-import/import-json/${entityType}`,  // 使用新的接口
                { data: mappedData },
                {
                  headers: {
                    'Content-Type': 'application/json'
                  }
                }
              );
            
            const result = response.data;
            
            if (result.failCount > 0) {
              message.warning(`导入完成: 成功${result.successCount}条，失败${result.failCount}条`);
            } else {
              message.success(`导入成功: 共导入${result.successCount}条记录`);
            }
            
            onSuccess();
            handleCancel();
          } catch (apiError) {
            // 如果后端API导入失败，则回退到原有导入方式
            console.warn('后端导入失败，使用本地导入:', apiError);
            const result = await batchImportService.import(entityType, file);
            
            if (result.failCount > 0) {
              message.warning(`导入完成: 成功${result.successCount}条，失败${result.failCount}条`);
            } else {
              message.success(`导入成功: 共导入${result.successCount}条记录`);
            }
            
            onSuccess();
            handleCancel();
          }
        } catch (parseError) {
          message.error('文件解析失败: ' + (parseError as Error).message);
        }
      }
    } catch (error) {
      message.error('导入失败: ' + (error as Error).message);
    } finally {
      setImporting(false);
    }
  };
  
  const handleCancel = () => {
    setFile(null);
    setValidationResult(null);
    setErrors([]);
    onCancel();
  };

  // 下载错误报告
  const downloadErrorReport = async (format: 'excel' | 'csv') => {
    if (!validationResult || !validationResult.errors || validationResult.errors.length === 0) {
      message.warning('没有错误信息可下载');
      return;
    }

    try {
      const response = await apiClient.post(
        `/crm/bulk-import/error-report/${entityType}?format_type=${format}`,
        validationResult,
        {
          responseType: 'blob',
          headers: {
            'Content-Type': 'application/json'
          }
        }
      );

      const blob = new Blob([response.data], {
        type: format === 'excel' 
          ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
          : 'text/csv;charset=utf-8;'
      });

      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.setAttribute('href', url);
      link.setAttribute('download', `${entityType}_error_report.${format === 'excel' ? 'xlsx' : 'csv'}`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      message.success(`错误报告下载成功`);
    } catch (error) {
      console.error('错误报告下载失败:', error);
      message.error('错误报告下载失败，请重试');
    }
  };
  
  const columns = [
    {
      title: '行号',
      dataIndex: 'row',
      key: 'row',
    },
    {
      title: '字段',
      dataIndex: 'field',
      key: 'field',
    },
    {
      title: '错误信息',
      dataIndex: 'message',
      key: 'message',
    },
  ];
  
  return (
    <Modal
      title={title}
      visible={visible}
      onCancel={handleCancel}
      footer={[
        <Button key="cancel" onClick={handleCancel}>
          取消
        </Button>,
        <Button key="download" onClick={downloadTemplate} icon={<DownloadOutlined />} loading={importing}>
          下载模板
        </Button>,
        <Button key="import" loading={importing} onClick={handleImport} icon={<UploadOutlined />}>
          验证数据
        </Button>,
        <Button
          key="confirm"
          type="primary"
          loading={importing}
          onClick={handleConfirmImport}
          disabled={!validationResult || (errors.length > 0 && errors.some(e => e.level !== 'warning'))}
        >
          确认导入
        </Button>,
      ]}
    >
      <div style={{ marginBottom: 16 }}>
        <Alert
          message="导入说明"
          description={
            <>
              <p>1. 请下载模板文件，按模板格式填写数据</p>
              <p>2. 支持CSV格式文件，文件大小不超过10MB</p>
              <p>3. 导入前会进行数据验证，验证通过后方可正式导入</p>
            </>
          }
          type="info"
          showIcon
        />
      </div>
      
      <Row gutter={16} style={{ marginBottom: 16 }}>
        <Col span={12}>
          <Select
            value={exportFormat}
            onChange={(value) => setExportFormat(value as 'csv' | 'xlsx')}
            style={{ width: '100%' }}
          >
            <Option value="csv">CSV格式</Option>
            <Option value="xlsx">Excel格式</Option>
          </Select>
        </Col>
        <Col span={12}>
          <Button 
            type="primary" 
            icon={<DownloadOutlined />} 
            onClick={downloadTemplate}
            style={{ width: '100%' }}
          >
            下载模板
          </Button>
        </Col>
      </Row>
      
      <Upload
        beforeUpload={beforeUpload}
        maxCount={1}
        onRemove={() => setFile(null)}
      >
        <Button icon={<UploadOutlined />}>选择CSV或Excel文件</Button>
      </Upload>
      
      {file && (
        <div style={{ marginTop: 16 }}>
          <p><FileExcelOutlined /> {file.name}</p>
        </div>
      )}
      
      {errors.length > 0 && (
        <div style={{ marginTop: 16 }}>
          <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'flex-end' }}>
            <Button 
              icon={<DownloadOutlined />} 
              onClick={() => downloadErrorReport('excel')}
              style={{ marginRight: 8 }}
            >
              下载Excel错误报告
            </Button>
            <Button 
              icon={<DownloadOutlined />} 
              onClick={() => downloadErrorReport('csv')}
            >
              下载CSV错误报告
            </Button>
          </div>
          <Table
            dataSource={errors}
            columns={columns}
            pagination={{ pageSize: 5 }}
            size="small"
            rowKey={(record) => `${record.row}-${record.field}`}
          />
        </div>
      )}
      
      {validationResult && errors.length === 0 && (
        <Alert
          message="数据验证通过"
          description={`共检测到${validationResult.totalCount}条记录，无错误`}
          type="success"
          showIcon
          style={{ marginTop: 16 }}
        />
      )}
    </Modal>
  );
};

export default BatchImportModal;