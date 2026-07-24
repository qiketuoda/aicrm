import React, { useState } from 'react';
import { Select, Col, Input } from 'antd';

const { Option } = Select;

interface ProductCustomSearchProps {
  onParamsChange?: (params: any) => void;
}

const ProductCustomSearch: React.FC<ProductCustomSearchProps> = ({ onParamsChange }) => {
  const [category, setCategory] = useState<string>('');
  const [brand, setBrand] = useState<string>('');
  const [status, setStatus] = useState<string>('');
  const [priceRange, setPriceRange] = useState<[number | null, number | null]>([null, null]);

  const handleCategoryChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newCategory = e.target.value || '';
    setCategory(newCategory);
    
    if (onParamsChange) {
      onParamsChange({ 
        productCategory: newCategory,
        brand,
        productStatus: status,
        minPrice: priceRange[0],
        maxPrice: priceRange[1]
      });
    }
  };

  const handleBrandChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newBrand = e.target.value;
    setBrand(newBrand);
    
    if (onParamsChange) {
      onParamsChange({ 
        productCategory: category,
        brand: newBrand,
        productStatus: status,
        minPrice: priceRange[0],
        maxPrice: priceRange[1]
      });
    }
  };

  const handleStatusChange = (value: string) => {
    const newStatus = value || '';
    setStatus(newStatus);
    
    if (onParamsChange) {
      onParamsChange({ 
        productCategory: category,
        brand,
        productStatus: newStatus,
        minPrice: priceRange[0],
        maxPrice: priceRange[1]
      });
    }
  };

  const handlePriceRangeChange = (index: number, value: string) => {
    const newValue = value ? Number(value) : null;
    const newPriceRange = [...priceRange] as [number | null, number | null];
    newPriceRange[index] = newValue;
    setPriceRange(newPriceRange);
    
    if (onParamsChange) {
      onParamsChange({ 
        productCategory: category,
        brand,
        productStatus: status,
        minPrice: newPriceRange[0],
        maxPrice: newPriceRange[1]
      });
    }
  };

  return (
    <>
      <Col span={6}>
        <div className="ant-form-item">
          <div className="ant-form-item-label">
            <label>产品分类</label>
          </div>
          <div className="ant-form-item-control">
            <Input
              placeholder="请输入产品分类"
              value={category}
              onChange={handleCategoryChange}
            />
          </div>
        </div>
      </Col>
      
      <Col span={6}>
        <div className="ant-form-item">
          <div className="ant-form-item-label">
            <label>品牌</label>
          </div>
          <div className="ant-form-item-control">
            <Input
              placeholder="请输入品牌"
              value={brand}
              onChange={handleBrandChange}
            />
          </div>
        </div>
      </Col>
      
      <Col span={6}>
        <div className="ant-form-item">
          <div className="ant-form-item-label">
            <label>产品状态</label>
          </div>
          <div className="ant-form-item-control">
            <Select
              placeholder="请选择产品状态"
              allowClear
              value={status}
              onChange={handleStatusChange}
              style={{ width: '100%' }}
            >
              <Option value="active">启用</Option>
              <Option value="inactive">停用</Option>
            </Select>
          </div>
        </div>
      </Col>
      
      <Col span={6}>
        <div className="ant-form-item">
          <div className="ant-form-item-label">
            <label>价格范围</label>
          </div>
          <div className="ant-form-item-control">
            <Input.Group compact>
              <Input
                style={{ width: '40%', textAlign: 'center' }}
                placeholder="最小值"
                type="number"
                value={priceRange[0] ?? ''}
                onChange={(e) => handlePriceRangeChange(0, e.target.value)}
              />
              <span style={{ width: '20%', textAlign: 'center', display: 'inline-block' }}>-</span>
              <Input
                style={{ width: '40%', textAlign: 'center' }}
                placeholder="最大值"
                type="number"
                value={priceRange[1] ?? ''}
                onChange={(e) => handlePriceRangeChange(1, e.target.value)}
              />
            </Input.Group>
          </div>
        </div>
      </Col>
    </>
  );
};

export default ProductCustomSearch;