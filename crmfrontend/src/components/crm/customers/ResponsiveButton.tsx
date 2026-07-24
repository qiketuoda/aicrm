import React from 'react';
import { Button, ButtonProps } from 'antd';
import type { SizeType } from 'antd/es/config-provider/SizeContext';

interface ResponsiveButtonProps extends ButtonProps {
  responsiveSize?: SizeType;
}

/**
 * 响应式按钮组件
 * 解决Ant Design Button在不同屏幕尺寸下的适配问题
 */
const ResponsiveButton: React.FC<ResponsiveButtonProps> = ({ 
  children, 
  responsiveSize, 
  size = 'middle',
  ...props 
}) => {
  // 根据屏幕大小动态调整按钮尺寸
  const getEffectiveSize = (): SizeType => {
    if (responsiveSize) return responsiveSize;
    // 这里可以根据窗口大小或其他条件动态判断
    const screenWidth = typeof window !== 'undefined' ? window.innerWidth : 1200;
    if (screenWidth < 768) {
      return 'small'; // 移动端小尺寸
    }
    return size;
  };

  return (
    <Button {...props} size={getEffectiveSize()}>
      {children}
    </Button>
  );
};

export default ResponsiveButton;