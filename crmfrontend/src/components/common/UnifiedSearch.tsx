import React, { useState, useRef } from 'react';
import { Card, Row, Col, Button, Space } from 'antd';
import { SearchOutlined, ReloadOutlined, UpOutlined, DownOutlined } from '@ant-design/icons';
import GlobalSearch, { SearchParams as GlobalSearchParams,GlobalSearchRef } from './GlobalSearch';

interface UnifiedSearchProps {
  onSearch: (params: any) => void;
  loading?: boolean;
  customFilters?: React.ReactNode;
  moduleName?: string; // 模块名称，用于动态加载对应的定制搜索组件
  globalSearchConfig?: {
    showKeywordSearch?: boolean;
    showDateRangeSearch?: boolean;
    keywordLabel?: string;
    dateRangeLabel?: string;
  };
}

const UnifiedSearch: React.FC<UnifiedSearchProps> = ({ 
  onSearch, 
  loading = false,
  customFilters,
  moduleName,
  globalSearchConfig = {}
}) => {
  const globalSearchRef = useRef<GlobalSearchRef>(null);
  const [globalSearchParams, setGlobalSearchParams] = useState<GlobalSearchParams>({});
  const [customFiltersParams, setCustomFiltersParams] = useState<any>({});
  const [dynamicCustomComponent, setDynamicCustomComponent] = useState<React.ReactNode>(null);
  const [collapsed, setCollapsed] = useState<boolean>(true); // 默认折叠状态

  // 动态导入定制搜索组件
  React.useEffect(() => {
    const loadCustomComponent = async () => {
      if (moduleName) {
        try {
          let CustomComponent: React.ComponentType<any> | null = null;
          
          // 使用明确的导入语句，避免完全动态的路径
          switch (moduleName) {
            case 'Customer':
              const customerModule = await import('./crm/CustomerCustomSearch');
              CustomComponent = customerModule.default;
              break;
            case 'Lead':
              try {
                const leadModule = await import('./crm/LeadCustomSearch');
                CustomComponent = leadModule.default;
              } catch (e) {
                console.warn('LeadCustomSearch component not found');
              }
              break;
            
            case 'Contact':
              try {
                const contactModule = await import('./crm/ContactCustomSearch');
                CustomComponent = contactModule.default;
              } catch (e) {
                console.warn('ContactCustomSearch component not found');
              }
              break;
            case 'FollowUp':
              try {
                const followUpModule = await import('./crm/FollowUpCustomSearch');
                CustomComponent = followUpModule.default;
              } catch (e) {
                console.warn('FollowUpCustomSearch component not found');
              }
              break;
            case 'PublicCustomer':
              try {
                const publicCustomerModule = await import('./crm/PublicCustomerCustomSearch');
                CustomComponent = publicCustomerModule.default;
              } catch (e) {
                console.warn('PublicCustomerCustomSearch component not found');
              }
              break;
            case 'Opportunity':
              try {
                const opportunityModule = await import('./crm/OpportunityCustomSearch');
                CustomComponent = opportunityModule.default;
              } catch (e) {
                console.warn('OpportunityCustomSearch component not found');
              }
              break;
            case 'Contract':
              try {
                const contractModule = await import('./crm/ContractCustomSearch');
                CustomComponent = contractModule.default;
              } catch (e) {
                console.warn('ContractCustomSearch component not found');
              }
              break;
            case 'Invoice':
              try {
                const invoiceModule = await import('./crm/InvoiceCustomSearch');
                CustomComponent = invoiceModule.default;
              } catch (e) {
                console.warn('InvoiceCustomSearch component not found');
              }
              break;
            case 'Order':
              try {
                const orderModule = await import('./crm/OrderCustomSearch');
                CustomComponent = orderModule.default;
              } catch (e) {
                console.warn('OrderCustomSearch component not found');
              }
              break;
            case 'Product':
              try {
                const productModule = await import('./crm/ProductCustomSearch');
                CustomComponent = productModule.default;
              } catch (e) {
                console.warn('ProductCustomSearch component not found');
              }
              break;
            default:
              console.warn(`No custom search component defined for module: ${moduleName}`);
          }
          
          if (CustomComponent) {
            setDynamicCustomComponent(
              <CustomComponent onParamsChange={handleCustomFiltersParamsChange} />
            );
          } else {
            setDynamicCustomComponent(null);
          }
        } catch (error) {
          console.error(`Failed to load custom search component for module '${moduleName}':`, error);
          setDynamicCustomComponent(null);
        }
      } else {
        setDynamicCustomComponent(null);
      }
    };

    loadCustomComponent();
  }, [moduleName]);

  const handleGlobalSearchParamsChange = (params: GlobalSearchParams) => {
    setGlobalSearchParams(params);
  };

  const handleCustomFiltersParamsChange = (params: any) => {
    setCustomFiltersParams(params);
  };

  const handleSearch = () => {
    // 合并所有搜索参数
    const allParams = { ...globalSearchParams, ...customFiltersParams };
    onSearch(allParams);
  };

  const handleReset = () => {
    // 重置GlobalSearch组件的表单
    if (globalSearchRef.current) {
      globalSearchRef.current.reset();
    }
    // 清空本地状态并触发搜索以加载全部数据
    setGlobalSearchParams({});
    setCustomFiltersParams({});
    onSearch({});
  };

  // 切换折叠状态
  const toggleCollapse = () => {
    setCollapsed(!collapsed);
  };

  // 确定使用哪种自定义过滤器
  const getCustomFilters = () => {
    // 优先使用传入的customFilters
    if (customFilters) {
      return React.cloneElement(customFilters as React.ReactElement<any>, {
        onParamsChange: handleCustomFiltersParamsChange
      });
    }
    
    // 其次使用动态加载的组件
    if (dynamicCustomComponent) {
      return dynamicCustomComponent;
    }
    
    // 默认不显示自定义过滤器
    return null;
  };

  const customFiltersComponent = getCustomFilters();

  return (
    <Card 
      size="small" 
      className="unified-search-card"
      styles={{
        body: {
          padding: '12px'
        }
      }}
      title={
        <Button 
          type="text" 
          icon={collapsed ? <DownOutlined /> : <UpOutlined />} 
          onClick={toggleCollapse}
          style={{ paddingLeft: 0 }}
        >
          {collapsed ? '展开搜索' : '收起搜索'}
        </Button>
      }
    >
      {!collapsed && (
        <>
          <GlobalSearch 
            ref={globalSearchRef} 
            onSearchParamsChange={handleGlobalSearchParamsChange}
            {...globalSearchConfig}
          />
          
          {customFiltersComponent && (
            <div style={{ marginTop: 8 }}>
              {customFiltersComponent}
            </div>
          )}
        </>
      )}
      
      <Row justify="end" style={{ marginTop: collapsed ? 0 : 12 }}>
        <Col>
          <Space size="small">
            <Button
              type="primary"
              icon={<SearchOutlined />}
              onClick={handleSearch}
              loading={loading}
              size="middle"
            >
              搜索
            </Button>
            <Button icon={<ReloadOutlined />} onClick={handleReset} size="middle">
              重置
            </Button>
          </Space>
        </Col>
      </Row>
    </Card>
  );
};

export default UnifiedSearch;













// 1. 移除 CustomSearch.tsx 文件（已按要求移除）

// 2. 更新 UnifiedSearch.tsx 以支持客户管理的定制化搜索
// 修改后的 UnifiedSearch.tsx
// import React, { useState, useRef } from 'react';
// import { Card, Row, Col, Button, Space } from 'antd';
// import { SearchOutlined, ReloadOutlined } from '@ant-design/icons';
// import GlobalSearch, { SearchParams as GlobalSearchParams,GlobalSearchRef } from './GlobalSearch';

// interface UnifiedSearchProps {
//   onSearch: (params: any) => void;
//   loading?: boolean;
//   customFilters?: React.ReactNode;
//   moduleName?: string; // 模块名称，用于动态加载对应的定制搜索组件
//   globalSearchConfig?: {
//     showKeywordSearch?: boolean;
//     showDateRangeSearch?: boolean;
//     keywordLabel?: string;
//     dateRangeLabel?: string;
//   };
// }

// const UnifiedSearch: React.FC<UnifiedSearchProps> = ({ 
//   onSearch, 
//   loading = false,
//   customFilters,
//   moduleName,
//   globalSearchConfig = {}
// }) => {
//   const globalSearchRef = useRef<GlobalSearchRef>(null);
//   const [globalSearchParams, setGlobalSearchParams] = useState<GlobalSearchParams>({});
//   const [customFiltersParams, setCustomFiltersParams] = useState<any>({});
//   const [dynamicCustomComponent, setDynamicCustomComponent] = useState<React.ReactNode>(null);

//   // 动态导入定制搜索组件
//   React.useEffect(() => {
//     const loadCustomComponent = async () => {
//       if (moduleName) {
//         try {
//           let CustomComponent: React.ComponentType<any> | null = null;
          
//           // 使用明确的导入语句，避免完全动态的路径
//           switch (moduleName) {
//             case 'Customer':
//               const customerModule = await import('./CustomerCustomSearch');
//               CustomComponent = customerModule.default;
//               break;
//             case 'Lead':
//               try {
//                 const leadModule = await import('./LeadCustomSearch');
//                 CustomComponent = leadModule.default;
//               } catch (e) {
//                 console.warn('LeadCustomSearch component not found');
//               }
//               break;
//             case 'Order':
//               try {
//                 const orderModule = await import('./OrderCustomSearch');
//                 CustomComponent = orderModule.default;
//               } catch (e) {
//                 console.warn('OrderCustomSearch component not found');
//               }
//               break;
//             case 'Contact':
//               try {
//                 const contactModule = await import('./ContactCustomSearch');
//                 CustomComponent = contactModule.default;
//               } catch (e) {
//                 console.warn('ContactCustomSearch component not found');
//               }
//               break;
//             case 'FollowUp':
//               try {
//                 const followUpModule = await import('./FollowUpCustomSearch');
//                 CustomComponent = followUpModule.default;
//               } catch (e) {
//                 console.warn('FollowUpCustomSearch component not found');
//               }
//               break;
//             case 'PublicCustomer':
//               try {
//                 const publicCustomerModule = await import('./PublicCustomerCustomSearch');
//                 CustomComponent = publicCustomerModule.default;
//               } catch (e) {
//                 console.warn('PublicCustomerCustomSearch component not found');
//               }
//               break;
//             default:
//               console.warn(`No custom search component defined for module: ${moduleName}`);
//           }
          
//           if (CustomComponent) {
//             setDynamicCustomComponent(
//               <CustomComponent onParamsChange={handleCustomFiltersParamsChange} />
//             );
//           } else {
//             setDynamicCustomComponent(null);
//           }
//         } catch (error) {
//           console.error(`Failed to load custom search component for module '${moduleName}':`, error);
//           setDynamicCustomComponent(null);
//         }
//       } else {
//         setDynamicCustomComponent(null);
//       }
//     };

//     loadCustomComponent();
//   }, [moduleName]);

//   const handleGlobalSearchParamsChange = (params: GlobalSearchParams) => {
//     setGlobalSearchParams(params);
//   };

//   const handleCustomFiltersParamsChange = (params: any) => {
//     setCustomFiltersParams(params);
//   };

//   const handleSearch = () => {
//     // 合并所有搜索参数
//     const allParams = { ...globalSearchParams, ...customFiltersParams };
//     onSearch(allParams);
//   };

//   const handleReset = () => {
//     // 重置GlobalSearch组件的表单
//     if (globalSearchRef.current) {
//       globalSearchRef.current.reset();
//     }
//     // 清空本地状态并触发搜索以加载全部数据
//     setGlobalSearchParams({});
//     setCustomFiltersParams({});
//     onSearch({});
//   };

//   // 确定使用哪种自定义过滤器
//   const getCustomFilters = () => {
//     // 优先使用传入的customFilters
//     if (customFilters) {
//       return React.cloneElement(customFilters as React.ReactElement<any>, {
//         onParamsChange: handleCustomFiltersParamsChange
//       });
//     }
    
//     // 其次使用动态加载的组件
//     if (dynamicCustomComponent) {
//       return dynamicCustomComponent;
//     }
    
//     // 默认不显示自定义过滤器
//     return null;
//   };

//   const customFiltersComponent = getCustomFilters();

//   return (
//     <Card 
//       size="small" 
//       className="unified-search-card"
//       styles={{
//         body: {
//           padding: '12px'
//         }
//       }}
//     >
//       <GlobalSearch 
//         ref={globalSearchRef} 
//         onSearchParamsChange={handleGlobalSearchParamsChange}
//         {...globalSearchConfig}
//       />
      
//       {customFiltersComponent && (
//         <div style={{ marginTop: 8 }}>
//           {customFiltersComponent}
//         </div>
//       )}
      
//       <Row justify="end" style={{ marginTop: 12 }}>
//         <Col>
//           <Space>
//             <Button
//               type="primary"
//               icon={<SearchOutlined />}
//               onClick={handleSearch}
//               loading={loading}
//             >
//               搜索
//             </Button>
//             <Button icon={<ReloadOutlined />} onClick={handleReset} size="middle">
//               重置
//             </Button>
//           </Space>
//         </Col>
//       </Row>
//     </Card>
//   );
// };

// export default UnifiedSearch;












// // 1. 移除 CustomSearch.tsx 文件（已按要求移除）

// // 2. 更新 UnifiedSearch.tsx 以支持客户管理的定制化搜索
// // 修改后的 UnifiedSearch.tsx
// import React, { useState, useRef } from 'react';
// import { Card, Row, Col, Button, Space } from 'antd';
// import { SearchOutlined, ReloadOutlined } from '@ant-design/icons';
// import GlobalSearch, { SearchParams as GlobalSearchParams, GlobalSearchRef } from './GlobalSearch';

// interface UnifiedSearchProps {
//   onSearch: (params: any) => void;
//   loading?: boolean;
//   customFilters?: React.ReactNode;
//   moduleName?: string; // 模块名称，用于动态加载对应的定制搜索组件
//   globalSearchConfig?: {
//     showKeywordSearch?: boolean;
//     showDateRangeSearch?: boolean;
//     keywordLabel?: string;
//     dateRangeLabel?: string;
//   };
// }

// const UnifiedSearch: React.FC<UnifiedSearchProps> = ({ 
//   onSearch, 
//   loading = false,
//   customFilters,
//   moduleName,
//   globalSearchConfig = {}
// }) => {
//   const globalSearchRef = useRef<GlobalSearchRef>(null);
//   const [globalSearchParams, setGlobalSearchParams] = useState<GlobalSearchParams>({});
//   const [customFiltersParams, setCustomFiltersParams] = useState<any>({});
//   const [dynamicCustomComponent, setDynamicCustomComponent] = useState<React.ReactNode>(null);

//   // 动态导入定制搜索组件
//   React.useEffect(() => {
//     const loadCustomComponent = async () => {
//       if (moduleName) {
//         try {
//           let CustomComponent: React.ComponentType<any> | null = null;
          
//           // 使用明确的导入语句，避免完全动态的路径
//           switch (moduleName) {
//             case 'Customer':
//               const customerModule = await import('./CustomerCustomSearch');
//               CustomComponent = customerModule.default;
//               break;
//             case 'Lead':
//               try {
//                 const leadModule = await import('./LeadCustomSearch');
//                 CustomComponent = leadModule.default;
//               } catch (e) {
//                 console.warn('LeadCustomSearch component not found');
//               }
//               break;
//             case 'Order':
//               try {
//                 const orderModule = await import('./OrderCustomSearch');
//                 CustomComponent = orderModule.default;
//               } catch (e) {
//                 console.warn('OrderCustomSearch component not found');
//               }
//               break;
//             default:
//               console.warn(`No custom search component defined for module: ${moduleName}`);
//           }
          
//           if (CustomComponent) {
//             setDynamicCustomComponent(
//               <CustomComponent onParamsChange={handleCustomFiltersParamsChange} />
//             );
//           } else {
//             setDynamicCustomComponent(null);
//           }
//         } catch (error) {
//           console.error(`Failed to load custom search component for module '${moduleName}':`, error);
//           setDynamicCustomComponent(null);
//         }
//       } else {
//         setDynamicCustomComponent(null);
//       }
//     };

//     loadCustomComponent();
//   }, [moduleName]);

//   const handleGlobalSearchParamsChange = (params: GlobalSearchParams) => {
//     setGlobalSearchParams(params);
//   };

//   const handleCustomFiltersParamsChange = (params: any) => {
//     setCustomFiltersParams(params);
//   };

//   const handleSearch = () => {
//     // 合并所有搜索参数
//     const allParams = { ...globalSearchParams, ...customFiltersParams };
//     onSearch(allParams);
//   };

//   const handleReset = () => {
//     // 重置GlobalSearch组件的表单
//     if (globalSearchRef.current) {
//       globalSearchRef.current.reset();
//     }
//     // 清空本地状态并触发搜索以加载全部数据
//     setGlobalSearchParams({});
//     setCustomFiltersParams({});
//     onSearch({});
//   };

//   // 确定使用哪种自定义过滤器
//   const getCustomFilters = () => {
//     // 优先使用传入的customFilters
//     if (customFilters) {
//       return React.cloneElement(customFilters as React.ReactElement<any>, {
//         onParamsChange: handleCustomFiltersParamsChange
//       });
//     }
    
//     // 其次使用动态加载的组件
//     if (dynamicCustomComponent) {
//       return dynamicCustomComponent;
//     }
    
//     // 默认不显示自定义过滤器
//     return null;
//   };

//   const customFiltersComponent = getCustomFilters();

//   return (
//     <Card size="small" className="unified-search-card">
//       <GlobalSearch 
//         ref={globalSearchRef} 
//         onSearchParamsChange={handleGlobalSearchParamsChange}
//         {...globalSearchConfig}
//       />
      
//       {customFiltersComponent && (
//         <div style={{ marginTop: 16 }}>
//           {customFiltersComponent}
//         </div>
//       )}
      
//       <Row justify="end" style={{ marginTop: 16 }}>
//         <Col>
//           <Space>
//             <Button
//               type="primary"
//               icon={<SearchOutlined />}
//               onClick={handleSearch}
//               loading={loading}
//             >
//               搜索
//             </Button>
//             <Button icon={<ReloadOutlined />} onClick={handleReset}>
//               重置
//             </Button>
//           </Space>
//         </Col>
//       </Row>
//     </Card>
//   );
// };

// export default UnifiedSearch;