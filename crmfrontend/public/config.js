window.APP_CONFIG = {
  VITE_AUTH_METHOD: "cookie",
  VITE_API_BASE_URL: "http://localhost:8003/api/v1",
  VITE_APP_NAME: "CRM系统",
  VITE_ENABLE_WECHAT_WORK_LOGIN: true,
  VITE_ENABLE_DINGTALK_LOGIN: false,
  VITE_WECHAT_WORK_LOGIN_MODE: "iframe",
  VITE_FETCH_CONFIG_FROM_BACKEND: false,
  VITE_USE_DEMO_DATA: false,
  VITE_DEMO_DATA_MODE: "mock",
  // 客户菜单配置项
  VITE_CUSTOMER_MENU_CONFIG: {
    showAllCustomersMenu: false,
    showIndividualCustomerMenu: false,
    showCompanyCustomerMenu: true,
    autoExpandCustomerMenu: false
  }
};