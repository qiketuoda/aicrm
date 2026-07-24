import  { lazy, Suspense, useEffect, useState } from 'react';
import { Routes, Route, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import MainLayout from '@/components/layout/MainLayout';
import PrivateRoute from '@/components/layout/PrivateRoute';
import RootRedirect from '@/components/RootRedirect';
import LogDetail from '@/pages/admin/logs/LogDetail';
import DynamicRoutes from '@/components/layout/DynamicRoutes'; // 添加动态路由导入
import apiClient from '@/services/api';

// 懒加载页面组件
const Login = lazy(() => import('@/pages/auth/Login'));
const ForgotPassword = lazy(() => import('@/pages/auth/ForgotPassword'));
const ResetPassword = lazy(() => import('@/pages/auth/ResetPassword'));
const Profile = lazy(() => import('@/pages/profile/Profile'));
const AdminDashboard = lazy(() => import('@/pages/admin/dashboard/AdminDashboard'));
const UserManagement = lazy(() => import('@/pages/admin/users/UserManagement'));
const MenuManagement = lazy(() => import('@/pages/admin/menus/Management'));
const RoleManagement = lazy(() => import('@/pages/admin/roles/RoleManagement'));
const PermissionManagement = lazy(() => import('@/pages/admin/permissions/PermissionManagement'));
const DepartmentManagement = lazy(() => import('@/pages/admin/departments/DepartmentManagement'));
const LogManagement = lazy(() => import('@/pages/admin/logs/LogManagement'));
const ConfigManagement = lazy(() => import('@/pages/admin/config/ConfigManagement'));
const BulkImportConfigManagement = lazy(() => import('@/pages/admin/bulkimportconfig/BulkImportConfigManagement'));
const EnterpriseIdentityImport = lazy(() => import('@/pages/crm/enterprise-identity/EnterpriseIdentityImport'));
const CrmDashboard = lazy(() => import('@/pages/crm/dashboard/CrmDashboard'));
const CustomerList = lazy(() => import('@/pages/crm/customers/CustomerList'));
const CustomerDetail = lazy(() => import('@/pages/crm/customers/CustomerDetail'));
const CustomerForm = lazy(() => import('@/pages/crm/customers/CustomerForm'));
const ContactList = lazy(() => import('@/pages/crm/contacts/ContactList'));
const ContactDetail = lazy(() => import('@/pages/crm/contacts/ContactDetail'));
const FollowupList = lazy(() => import('@/pages/crm/followups/FollowupList'));
const FollowupDetail = lazy(() => import('@/pages/crm/followups/FollowupDetail'));
// 公海客户相关组件
const PublicCustomerList = lazy(() => import('@/pages/crm/public-customers/PublicCustomerList'));
const PublicCustomerDetail = lazy(() => import('@/pages/crm/public-customers/PublicCustomerDetail'));
// 商机管理相关组件
const OpportunityList = lazy(() => import('@/pages/crm/opportunities/OpportunityList'));
const OpportunityDetail = lazy(() => import('@/pages/crm/opportunities/OpportunityDetail'));
// 合同管理相关组件
const ContractList = lazy(() => import('@/pages/crm/contracts/ContractList'));
const ContractDetail = lazy(() => import('@/pages/crm/contracts/ContractDetail'));
// ContractDetail 包装组件，提供 onClose 回调
const ContractDetailWithNavigate = (props: any) => {
  const navigate = useNavigate();
  const handleClose = () => {
    navigate('/crm/contracts');
  };
  return <ContractDetail {...props} onClose={handleClose} />;
};

// 订单管理相关组件
const OrderList = lazy(() => import('@/pages/crm/orders/OrderList'));
const OrderDetail = lazy(() => import('@/pages/crm/orders/OrderDetail'));


// OrderDetail 包装组件，提供必要的回调函数
const OrderDetailWithNavigate = (props: any) => {
  const navigate = useNavigate();
  const handleClose = () => {
    navigate('/crm/orders');
  };
  const handleSuccess = () => {
    navigate('/crm/orders');
  };
  return <OrderDetail {...props} onClose={handleClose} onSuccess={handleSuccess} />;
};



// 产品与服务管理相关组件
const ProductList = lazy(() => import('@/pages/crm/products/ProductList'));
const ProductDetail = lazy(() => import('@/pages/crm/products/ProductDetail'));
// 数据统计与分析相关组件
const StatisticsDashboard = lazy(() => import('@/pages/crm/statistics/StatisticsDashboard'));
const CustomerAnalysis = lazy(() => import('@/pages/crm/statistics/CustomerAnalysis'));
const OpportunityAnalysis = lazy(() => import('@/pages/crm/statistics/OpportunityAnalysis'));
const PerformanceRanking = lazy(() => import('@/pages/crm/statistics/PerformanceRanking'));

const ProjectAnalysis = lazy(() => import('@/pages/crm/projectanalysis/index'));
const ProjectGroupDetail = lazy(() => import('@/pages/crm/projectanalysis/ProjectGroupDetail'));


const NotFound = lazy(() => import('@/pages/errors/NotFound'));
const Forbidden = lazy(() => import('@/pages/errors/Forbidden'));
// 发票管理相关组件
const InvoiceList = lazy(() => import('@/pages/crm/invoices/InvoiceList'));
const InvoiceDetail = lazy(() => import('@/pages/crm/invoices/InvoiceDetail'));

// ProductDetail 包装组件，提供必要的回调函数
const ProductDetailWithNavigate = (props: any) => {
  const navigate = useNavigate();
  const handleClose = () => {
    navigate('/crm/products');
  };
  const handleSuccess = () => {
    navigate('/crm/products');
  };
  return <ProductDetail {...props} onClose={handleClose} onSuccess={handleSuccess} />;
};

// InvoiceDetail 包装组件，提供必要的回调函数
const InvoiceDetailWithNavigate = (props: any) => {
  const navigate = useNavigate();
  const handleClose = () => {
    navigate('/crm/invoices');
  };
  const handleSuccess = () => {
    navigate('/crm/invoices');
  };
  return <InvoiceDetail {...props} onClose={handleClose} onSuccess={handleSuccess} />;
};


// 企微消息 Token 登录处理组件
function WechatMessageLoginHandler() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [isProcessing, setIsProcessing] = useState(false);

  useEffect(() => {
    const token = searchParams.get('token');
    if (token) {
      processToken(token);
    }
  }, [searchParams]);

  const processToken = async (token: string) => {
    setIsProcessing(true);
    try {
      const response = await apiClient.post('/auth/wechat-message-login', {
        token: token
      });
      
      const data = response.data;
      
      // 清除 URL 中的 token 参数
      const newUrl = new URL(window.location.href);
      newUrl.searchParams.delete('token');
      window.history.replaceState({}, '', newUrl.toString());
      
      // 如果有 followup_id，跳转到对应的跟进记录详情页
      if (data.followup_id) {
        navigate(`/crm/followups/${data.followup_id}`, { replace: true });
      } else {
        // 否则跳转到首页
        navigate('/', { replace: true });
      }
    } catch (error) {
      console.error('企微消息 Token 登录失败:', error);
      // 登录失败，清除 token 参数，跳转到登录页
      const newUrl = new URL(window.location.href);
      newUrl.searchParams.delete('token');
      window.history.replaceState({}, '', newUrl.toString());
      navigate('/login', { replace: true });
    } finally {
      setIsProcessing(false);
    }
  };

  // 只有在处理 token 时才显示登录中
  if (!isProcessing) {
    return null;
  }

  return (
    <div style={{
      position: 'fixed',
      top: '50%',
      left: '50%',
      transform: 'translate(-50%, -50%)',
      padding: '20px 40px',
      background: 'white',
      borderRadius: '8px',
      boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
      zIndex: 9999
    }}>
      登录中...
    </div>
  );
}

function AppRoutes() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <WechatMessageLoginHandler />
      <Routes>
        {/* 不需要布局的公开路由 */}
        <Route path="/login" element={<Login />} />
        <Route path="/auth/forgot-password" element={<ForgotPassword />} />
        <Route path="/auth/reset-password" element={<ResetPassword />} />
        
        {/* 需要布局的受保护路由 */}
        <Route element={<MainLayout />}>
          <Route path="/" element={<RootRedirect />} />
          <Route path="/profile" element={<PrivateRoute><Profile /></PrivateRoute>} />
          
          {/* 管理员路由 */}
          <Route 
            path="/admin/dashboard" 
            element={
              <PrivateRoute requiredRole="admin">
                <AdminDashboard />
              </PrivateRoute>
            } 
          />
          <Route 
            path="/admin/users" 
            element={
              <PrivateRoute requiredRole="admin">
                <UserManagement />
              </PrivateRoute>
            } 
          />
          <Route 
            path="/admin/menus" 
            element={
              <PrivateRoute requiredRole="admin">
                <MenuManagement />
              </PrivateRoute>
            } 
          />
          <Route 
            path="/admin/roles" 
            element={
              <PrivateRoute requiredRole="admin">
                <RoleManagement />
              </PrivateRoute>
            } 
          />
          <Route 
            path="/admin/permissions" 
            element={
              <PrivateRoute requiredRole="admin">
                <PermissionManagement />
              </PrivateRoute>
            } 
          />
          <Route 
            path="/admin/departments" 
            element={
              <PrivateRoute requiredRole="admin">
                <DepartmentManagement />
              </PrivateRoute>
            } 
          />
          <Route 
            path="/admin/logs" 
            element={
              <PrivateRoute requiredRole="admin">
                <LogManagement />
              </PrivateRoute>
            } 
          />
          {/*嵌套路由：日志详情页 */}
          <Route 
            path="/admin/logs/:id" 
            element={
              <PrivateRoute requiredRole="admin">
                <LogDetail />
              </PrivateRoute>
            } 
          />
          <Route 
            path="/admin/config" 
            element={
              <PrivateRoute requiredRole="admin">
                <ConfigManagement />
              </PrivateRoute>
            } 
          />
          <Route 
            path="/admin/bulk-import-config" 
            element={
              <PrivateRoute requiredRole="admin">
                <BulkImportConfigManagement />
              </PrivateRoute>
            } 
          />
          <Route 
            path="/admin/enterprise-identity" 
            element={
              <PrivateRoute requiredRole="admin">
                <EnterpriseIdentityImport />
              </PrivateRoute>
            } 
          />
          
          {/* CRM路由 */}
          <Route 
            path="/crm/dashboard" 
            element={
              <PrivateRoute requiredRole="user">
                <CrmDashboard />
              </PrivateRoute>
            } 
          />
          <Route 
            path="/crm/customers" 
            element={
              <PrivateRoute requiredRole="user">
                <CustomerList />
              </PrivateRoute>
            } 
          />
          <Route 
          path="/crm/customers/:id" 
          element={
          <PrivateRoute requiredRole="user">
          <CustomerDetail />
          </PrivateRoute>
          } 
          />
          <Route 
          path="/crm/customers/create" 
        element={
          <PrivateRoute requiredRole="user">
          <CustomerForm type="create" />
          </PrivateRoute>
         } 
        />
        <Route 
        path="/crm/customers/:id/edit" 
        element={
        <PrivateRoute requiredRole="user">
          <CustomerForm type="edit" />
          </PrivateRoute>
        } 
        />

        {/*联系人相关路由*/}
        <Route 
            path="/crm/contacts" 
            element={
              <PrivateRoute requiredRole="user">
                <ContactList />
              </PrivateRoute>
            } 
          />
          <Route 
            path="/crm/contacts/create" 
            element={
              <PrivateRoute requiredRole="user">
                <ContactDetail mode="create" />
              </PrivateRoute>
            } 
          />
          <Route 
            path="/crm/contacts/:id" 
            element={
              <PrivateRoute requiredRole="user">
                <ContactDetail mode="view" />
              </PrivateRoute>
            } 
          />
          <Route 
            path="/crm/contacts/:id/edit" 
            element={
              <PrivateRoute requiredRole="user">
                <ContactDetail mode="edit" />
              </PrivateRoute>
            } 
          />
          {/* 跟进记录管理 */}
          <Route 
            path="/crm/followups" 
            element={
              <PrivateRoute>
                <FollowupList />
              </PrivateRoute>
            } 
          />
          <Route 
            path="/crm/followups/create" 
            element={
              <PrivateRoute>
                <FollowupDetail mode="create" />
              </PrivateRoute>
            } 
          />
          <Route 
            path="/crm/followups/:id" 
            element={
              <PrivateRoute>
                <FollowupDetail mode="view" />
              </PrivateRoute>
            } 
          />
          <Route 
            path="/crm/followups/:id/edit" 
            element={
              <PrivateRoute>
                <FollowupDetail mode="edit" />
              </PrivateRoute>
            } 
          />
          {/* 公海客户路由 */}
        <Route 
          path="/crm/public-customers" 
          element={
            <PrivateRoute requiredRole="user">
              <PublicCustomerList />
            </PrivateRoute>
          } 
        />
        <Route 
          path="/crm/public-customers/create" 
          element={
            <PrivateRoute requiredRole="user">
              <PublicCustomerDetail mode="create" />
            </PrivateRoute>
          } 
        />
        <Route 
          path="/crm/public-customers/:id" 
          element={
            <PrivateRoute requiredRole="user">
              <PublicCustomerDetail mode="view" />
            </PrivateRoute>
          } 
        />
        <Route 
          path="/crm/public-customers/:id/edit" 
          element={
            <PrivateRoute requiredRole="user">
              <PublicCustomerDetail mode="edit" />
            </PrivateRoute>
          } 
        />
        {/* 商机管理路由 */}
        <Route 
          path="/crm/opportunities" 
          element={
            <PrivateRoute requiredRole="user">
              <OpportunityList />
            </PrivateRoute>
          } 
        />
        <Route 
          path="/crm/opportunities/create" 
          element={
            <PrivateRoute requiredRole="user">
              <OpportunityDetail mode="create" />
            </PrivateRoute>
          } 
        />
        <Route 
          path="/crm/opportunities/:id" 
          element={
            <PrivateRoute requiredRole="user">
              <OpportunityDetail mode="view" />
            </PrivateRoute>
          } 
        />
        <Route 
          path="/crm/opportunities/:id/edit" 
          element={
            <PrivateRoute requiredRole="user">
              <OpportunityDetail mode="edit" />
            </PrivateRoute>
          } 
        />

          {/* 合同管理路由 */}
        <Route 
          path="/crm/contracts" 
          element={
            <PrivateRoute requiredRole="user">
              <ContractList />
            </PrivateRoute>
          } 
        />
        <Route 
          path="/crm/contracts/create" 
          element={
            <PrivateRoute requiredRole="user">
              <ContractDetailWithNavigate mode="create" />
            </PrivateRoute>
          } 
        />
        <Route 
          path="/crm/contracts/:id" 
          element={
            <PrivateRoute requiredRole="user">
              <ContractDetailWithNavigate mode="view" />
            </PrivateRoute>
          } 
        />
        <Route 
          path="/crm/contracts/:id/edit" 
          element={
            <PrivateRoute requiredRole="user">
              <ContractDetailWithNavigate mode="edit" />
            </PrivateRoute>
          } 
        />

          {/* 订单管理路由 */}
        <Route 
          path="/crm/orders" 
          element={
            <PrivateRoute requiredRole="user">
              <OrderList />
            </PrivateRoute>
          } 
        />
        <Route 
          path="/crm/orders/create" 
          element={
            <PrivateRoute requiredRole="user">
              <OrderDetailWithNavigate mode="create" />
            </PrivateRoute>
          } 
        />
        <Route 
          path="/crm/orders/:id" 
          element={
            <PrivateRoute requiredRole="user">
              <OrderDetailWithNavigate mode="view" />
            </PrivateRoute>
          } 
        />
        <Route 
          path="/crm/orders/:id/edit" 
          element={
            <PrivateRoute requiredRole="user">
              <OrderDetailWithNavigate mode="edit" />
            </PrivateRoute>
          } 
        />

          {/* 发票管理路由 */}
        <Route 
          path="/crm/invoices" 
          element={
            <PrivateRoute requiredRole="user">
              <InvoiceList />
            </PrivateRoute>
          } 
        />
        <Route 
          path="/crm/invoices/create" 
          element={
            <PrivateRoute requiredRole="user">
              <InvoiceDetailWithNavigate mode="create" />
            </PrivateRoute>
          } 
        />
        <Route 
          path="/crm/invoices/:id" 
          element={
            <PrivateRoute requiredRole="user">
              <InvoiceDetailWithNavigate mode="view" />
            </PrivateRoute>
          } 
        />
        <Route 
          path="/crm/invoices/:id/edit" 
          element={
            <PrivateRoute requiredRole="user">
              <InvoiceDetailWithNavigate mode="edit" />
            </PrivateRoute>
          } 
        />

          {/* 产品与服务管理路由 */}
        <Route 
          path="/crm/products" 
          element={
            <PrivateRoute requiredRole="user">
              <ProductList />
            </PrivateRoute>
          } 
        />
        <Route 
          path="/crm/products/create" 
          element={
            <PrivateRoute requiredRole="user">
              <ProductDetailWithNavigate mode="create" />
            </PrivateRoute>
          } 
        />
        <Route 
          path="/crm/products/:id" 
          element={
            <PrivateRoute requiredRole="user">
              <ProductDetailWithNavigate mode="view" />
            </PrivateRoute>
          } 
        />
        <Route 
          path="/crm/products/:id/edit" 
          element={
            <PrivateRoute requiredRole="user">
              <ProductDetailWithNavigate mode="edit" />
            </PrivateRoute>
          } 
        />
          {/* 数据统计与分析路由 */}
        <Route 
          path="/crm/statistics" 
          element={
            <Navigate to="/crm/statistics/dashboard" replace />
          } 
        />
        <Route 
          path="/crm/statistics/dashboard" 
          element={
            <PrivateRoute requiredRole="user">
              <StatisticsDashboard />
            </PrivateRoute>
          } 
        />
        <Route 
          path="/crm/customer-analysis" 
          element={
            <PrivateRoute requiredRole="user">
              <CustomerAnalysis />
            </PrivateRoute>
          } 
        />
        <Route 
          path="/crm/opportunity-analysis" 
          element={
            <PrivateRoute requiredRole="user">
              <OpportunityAnalysis />
            </PrivateRoute>
          } 
        />

          <Route 
          path="/crm/performance-ranking" 
          element={
            <PrivateRoute requiredRole="user">
              <PerformanceRanking />
            </PrivateRoute>
          } 
        />
        <Route 
          path="/crm/projectanalysis" 
          element={
            <PrivateRoute requiredRole="user">
              <ProjectAnalysis />
            </PrivateRoute>
          } 
        />
        <Route 
          path="/crm/projectanalysis/detail/:category" 
          element={
            <PrivateRoute requiredRole="user">
              <ProjectGroupDetail />
            </PrivateRoute>
          } 
        />

          {/* 动态路由 */}
          <Route path="/*" element={<DynamicRoutes />} />

          
          {/* 错误页面 */}
          <Route path="/404" element={<NotFound />} />
          <Route path="/403" element={<Forbidden />} />
        </Route>

        {/* 默认重定向到根路径，让RootRedirect处理 */}
        <Route path="/" element={<Navigate to="/login" replace />} />
        {/* <Route path="/login" element={<Login />} /> */}
      </Routes>
    </Suspense>
  );
}

export default AppRoutes;