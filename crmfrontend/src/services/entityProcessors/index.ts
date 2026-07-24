export interface BatchImportOptions{
  validateOnly?: boolean;
  skipErrors?: boolean;
  chunkSize?: number;
  concurrency?: number;
}

export interface ImportValidationError {
  row: number;
  field: string;
  message: string;
  level?: 'error' | 'warning';
}

export interface BatchImportResult<T> {
  successCount: number;
  failCount: number;
  totalCount: number;
  errors: ImportValidationError[];
  data: T[];
}

export interface EntityProcessor<T = any> {
  getFieldMapping(): Record<string, string | ((value: any) => any)>;
  getValidationRules(): Array<{
    field: string;
    validator: (value: any) => boolean;
    message: string;
  }>;
  parse?(data: any[]): T[];
  validate?(data: T[]): Promise<{
    isValid: boolean;
    errors: ImportValidationError[];
  }>;
  import?(data: T[], options?: BatchImportOptions): Promise<BatchImportResult<T>>;
}

export interface ValidationResult {
  isValid: boolean;
  errors: ImportValidationError[];
}