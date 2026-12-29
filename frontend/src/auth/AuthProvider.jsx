import { useCallback, useEffect, useMemo, useState } from 'react';
import { saas } from '../api/saas';
import { AuthCtx } from './useAuth';

// Token phiên lưu ở localStorage; mật khẩu không lưu ở trình duyệt.
const KEY = 'marlens-phien';

function readToken() {
  try { return localStorage.getItem(KEY); } catch { return null; }
}
function writeToken(t) {
  try {
    if (t) localStorage.setItem(KEY, t);
    else localStorage.removeItem(KEY);
  } catch { /* trình duyệt chặn localStorage: chỉ giữ trong phiên này */ }
}

export default function AuthProvider({ children }) {
  const [token, setToken] = useState(readToken);
  const [account, setAccount] = useState(null);
  // checking: đang hỏi backend token còn hiệu lực không
  const [checking, setChecking] = useState(() => !!readToken());

  const clear = useCallback(() => {
    writeToken(null);
    setToken(null);
    setAccount(null);
  }, []);

  useEffect(() => {
    if (!token) return undefined;
    let active = true;
    saas.toi(token).then(
      (tk) => { if (active) { setAccount(tk); setChecking(false); } },
      (e) => {
        if (!active) return;
        if (e.status === 401) clear();
        setChecking(false);
      },
    );
    return () => { active = false; };
  }, [token, clear]);

  const signedIn = useCallback(({ token: t, tai_khoan: tk }) => {
    writeToken(t);
    setToken(t);
    setAccount(tk);
  }, []);

  const value = useMemo(() => ({
    token,
    account,
    checking,
    plan: account?.goi ?? 'mien_phi',
    can: (quyen) => !!account?.quyen?.includes(quyen),
    register: (body) => saas.dangKy(body).then((r) => { signedIn(r); return r.tai_khoan; }),
    login: (body) => saas.dangNhap(body).then((r) => { signedIn(r); return r.tai_khoan; }),
    logout: () => {
      const t = token;
      clear();
      if (t) saas.dangXuat(t).catch(() => { /* phiên đã hết hạn: bỏ qua */ });
    },
    setAccount,
    refresh: () => (token ? saas.toi(token).then(setAccount) : Promise.resolve()),
  }), [token, account, checking, signedIn, clear]);

  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}
