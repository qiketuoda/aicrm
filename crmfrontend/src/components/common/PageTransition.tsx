import React, { createContext, useContext, useRef } from 'react';
import { CSSTransition } from 'react-transition-group';
import { motion } from 'framer-motion';

// 定义装饰器上下文类型
interface PageTransitionContextType {
  transitionClass: string;
  timeout: number;
}

// 创建装饰器上下文
const PageTransitionContext = createContext<PageTransitionContextType>({
  transitionClass: 'page-fade',
  timeout: 500
});

// 装饰器Provider组件
interface PageTransitionProviderProps {
  children: React.ReactNode;
  transitionClass?: string;
  timeout?: number;
}

export const PageTransitionProvider: React.FC<PageTransitionProviderProps> = ({
  children,
  transitionClass = 'page-fade',
  timeout = 500
}) => {
  return (
    <PageTransitionContext.Provider value={{ transitionClass, timeout }}>
      {children}
    </PageTransitionContext.Provider>
  );
};

interface PageTransitionProps {
  children: React.ReactNode;
  delay?: number;
  type?: 'fade' | 'jelly' | 'slide';
}

const PageTransition: React.FC<PageTransitionProps> = ({ children, delay = 0, type = 'fade' }) => {
  const getVariants = () => {
    switch (type) {
      case 'jelly':
        return {
          initial: { opacity: 0, scale: 0.95 },
          animate: {
            opacity: 1,
            scale: 1,
            transition: {
              type: "spring" as const,
              stiffness: 300,
              damping: 20,
              delay
            }
          },
          exit: {
            opacity: 0,
            scale: 0.95,
            transition: {
              duration: 0.2,
              delay
            }
          }
        };
      case 'slide':
        return {
          initial: { opacity: 0, x: 20 },
          animate: {
            opacity: 1,
            x: 0,
            transition: {
              duration: 0.3,
              delay
            }
          },
          exit: {
            opacity: 0,
            x: -20,
            transition: {
              duration: 0.2,
              delay
            }
          }
        };
      default: // fade
        return {
          initial: { opacity: 0, y: 20 },
          animate: {
            opacity: 1,
            y: 0,
            transition: {
              duration: 0.3,
              delay
            }
          },
          exit: {
            opacity: 0,
            y: -20,
            transition: {
              duration: 0.2,
              delay
            }
          }
        };
    }
  };

  return (
    <motion.div
      initial="initial"
      animate="animate"
      exit="exit"
      variants={getVariants()}
    >
      {children}
    </motion.div>
  );
};

export default PageTransition;

// 高阶组件装饰器
interface WithPageTransitionProps {
  in?: boolean;
  onExited?: () => void;
}

export const withPageTransition = <P extends object>(
  WrappedComponent: React.ComponentType<P>
) => {
  return (props: P & WithPageTransitionProps) => {
    const { transitionClass, timeout } = useContext(PageTransitionContext);
    const nodeRef = useRef(null);
    const inProp = props.in !== undefined ? props.in : true;
    // 过滤掉过渡动画相关的属性，只传递原始组件的属性
    const { in: _, onExited: __, ...restProps } = props;
    return (
      <CSSTransition
        in={inProp}
        nodeRef={nodeRef}
        timeout={timeout}
        classNames={transitionClass}
        unmountOnExit
        onExited={props.onExited}
      >
        {/* 移除额外的div包装器，直接渲染组件 */}
        <div ref={nodeRef} style={{ width: '100%', height: '100%' }}>
          <WrappedComponent {...restProps as P} />
        </div>
      </CSSTransition>
    );
  };
};

// 页面过渡动画的CSS样式组件
export const PageTransitionStyles: React.FC = () => {
  return (
    <style>{`
      /* 默认淡入淡出动画 */
      .page-fade-enter {
        opacity: 0;
        transform: translateY(10px);
      }
      
      .page-fade-enter-active {
        opacity: 1;
        transform: translateY(0);
        transition: opacity 600ms cubic-bezier(0.25, 0.8, 0.25, 1), transform 600ms cubic-bezier(0.25, 0.8, 0.25, 1);
      }
      
      .page-fade-exit {
        opacity: 1;
      }
      
      .page-fade-exit-active {
        opacity: 0;
        transition: opacity 400ms cubic-bezier(0.4, 0, 0.6, 1);
      }
      
      /* 滑动动画 */
      .page-slide-enter {
        opacity: 0;
        transform: translateX(100%);
      }
      
      .page-slide-enter-active {
        opacity: 1;
        transform: translateX(0);
        transition: opacity 600ms cubic-bezier(0.25, 0.8, 0.25, 1), transform 600ms cubic-bezier(0.25, 0.8, 0.25, 1);
      }
      
      .page-slide-exit {
        opacity: 1;
        transform: translateX(0);
      }
      
      .page-slide-exit-active {
        opacity: 0;
        transform: translateX(-100%);
        transition: opacity 400ms cubic-bezier(0.4, 0, 0.6, 1), transform 400ms cubic-bezier(0.4, 0, 0.6, 1);
      }
      
      /* 文本上浮动画 */
      .text-float-enter {
        opacity: 0;
        transform: translateY(20px);
      }
      
      .text-float-enter-active {
        opacity: 1;
        transform: translateY(0);
        transition: opacity 600ms cubic-bezier(0.25, 0.8, 0.25, 1), transform 600ms cubic-bezier(0.25, 0.8, 0.25, 1);
      }
      
      .text-float-exit {
        opacity: 1;
        transform: translateY(0);
      }
      
      .text-float-exit-active {
        opacity: 0;
        transform: translateY(-10px);
        transition: opacity 400ms cubic-bezier(0.4, 0, 0.6, 1), transform 400ms cubic-bezier(0.4, 0, 0.6, 1);
      }
    `}</style>
  );
};

// 创建专用的文本上浮动画Provider
interface TextFloatTransitionProviderProps {
  children: React.ReactNode;
  timeout?: number;
}

export const TextFloatTransitionProvider: React.FC<TextFloatTransitionProviderProps> = ({
  children,
  timeout = 600
}) => {
  return (
    <PageTransitionContext.Provider value={{ transitionClass: 'text-float', timeout }}>
      {children}
    </PageTransitionContext.Provider>
  );
};

