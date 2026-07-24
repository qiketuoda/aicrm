// 页面切换动画装饰器
import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

class PageTransitionDecorator {
  private static instance: PageTransitionDecorator;
  private animationClass: string = 'page-transition';
  private animationDuration: number = 300;

  private constructor() {}

  static getInstance(): PageTransitionDecorator {
    if (!PageTransitionDecorator.instance) {
      PageTransitionDecorator.instance = new PageTransitionDecorator();
    }
    return PageTransitionDecorator.instance;
  }

  // 添加动画样式到页面
  private addAnimationStyles() {
    if (document.getElementById('page-transition-styles')) {
      return;
    }

    const style = document.createElement('style');
    style.id = 'page-transition-styles';
    style.textContent = `
      .page-transition-container {
        position: relative;
        overflow: hidden;
      }
      
      .page-fade-enter {
        opacity: 0;
        transform: translateX(20px);
      }
      
      .page-fade-enter-active {
        opacity: 1;
        transform: translateX(0);
        transition: opacity ${this.animationDuration}ms ease-out, transform ${this.animationDuration}ms ease-out;
      }
      
      .page-fade-exit {
        opacity: 1;
      }
      
      .page-fade-exit-active {
        opacity: 0;
        transform: translateX(-20px);
        transition: opacity ${this.animationDuration}ms ease-in, transform ${this.animationDuration}ms ease-in;
      }
    `;
    document.head.appendChild(style);
  }

  // 为页面内容容器添加动画类
  applyTransitionEffect() {
    this.addAnimationStyles();
    
    const contentContainer = document.querySelector('.ant-layout-content > div');
    if (contentContainer) {
      contentContainer.classList.add('page-transition-container');
      
      // 添加进入动画类
      contentContainer.classList.add('page-fade-enter');
      setTimeout(() => {
        contentContainer.classList.add('page-fade-enter-active');
      }, 10);
      
      // 清理动画类
      setTimeout(() => {
        contentContainer.classList.remove('page-fade-enter', 'page-fade-enter-active');
      }, this.animationDuration + 50);
    }
  }
}

export default PageTransitionDecorator;