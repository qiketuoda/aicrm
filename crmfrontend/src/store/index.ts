import { configureStore } from '@reduxjs/toolkit';
import authReducer from './slices/authSlice';
import usersReducer from './slices/usersSlice';
import menuReducer from './slices/menuSlice';
import contactReducer from './slices/contactSlice';
import customerReducer from './slices/customerSlice';
import leadReducer from './slices/leadSlice';
import opportunityReducer from './slices/opportunitySlice';
import contractReducer from './slices/contractSlice';
import followUpReducer from './slices/followUpSlice';
import orderReducer from './slices/orderSlice';
import invoiceReducer from './slices/invoiceSlice';
import publicCustomerReducer from './slices/publicCustomerSlice';
import productReducer from './slices/productSlice';

export const store = configureStore({
  reducer: {
    auth: authReducer,
    users: usersReducer,
    menu: menuReducer,
    contacts: contactReducer,
    customers: customerReducer,
    leads: leadReducer,
    opportunities: opportunityReducer,
    contracts: contractReducer,
    followUps: followUpReducer,
    orders: orderReducer,
    invoices: invoiceReducer,
    publicCustomers: publicCustomerReducer,
    products: productReducer,
  },
});

// 从 store 本身推断 [RootState](file://d:\官网\CRM项目\crmfrontend\src\store\index.ts#L13-L13) 和 [AppDispatch](file://d:\官网\CRM项目\crmfrontend\src\store\index.ts#L14-L14) 类型
export type RootState = ReturnType<typeof store.getState>;
// 推断类型时，`{dispatch: thunkDispatch}` 会与 `{dispatch: }` 合并
export type AppDispatch = typeof store.dispatch;

export default store;