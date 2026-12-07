import { useEffect, useState } from 'react';

// Trả về giá trị sau khi ngừng thay đổi `delay` ms (dùng cho ô tìm kiếm gợi ý)
export function useDebounced(value, delay = 300) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return v;
}