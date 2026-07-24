/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_ENABLE_WECHAT_WORK_LOGIN: string;
  readonly VITE_ENABLE_DINGTALK_LOGIN: string;
  readonly VITE_APP_NAME: string;
  readonly VITE_API_BASE_URL: string;
  readonly VITE_WECHAT_WORK_LOGIN_MODE: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}