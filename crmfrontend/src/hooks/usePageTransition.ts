// 自定义Hook用于页面切换动画
import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import PageTransitionDecorator from '@/utils/PageTransitionDecorator';

const usePageTransition = () => {
  const location = useLocation();
  const pageDecorator = PageTransitionDecorator.getInstance();

  useEffect(() => {
    // 每次路由变化时应用页面过渡动画
    pageDecorator.applyTransitionEffect();
  }, [location]);

  return null;
};

export default usePageTransition;