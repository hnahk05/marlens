import { createContext, useContext } from 'react';

// Tài khoản MarLens đang đăng nhập (gói dịch vụ SaaS, bản demo). Tách khỏi AuthProvider.jsx
// để file component chỉ export component (quy tắc react-refresh/only-export-components).
export const AuthCtx = createContext(null);
export const useAuth = () => useContext(AuthCtx);
