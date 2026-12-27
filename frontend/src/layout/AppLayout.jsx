import { useEffect, useState } from 'react';
import { Grid, Tooltip } from 'antd';
import { InfoCircleOutlined, LeftOutlined, RightOutlined } from '@ant-design/icons';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import MapView from '../map/MapView';
import Legend from '../components/Legend';
import Logo from '../components/Logo';
import { LAYOUT } from '../theme';
import LangSwitch from '../i18n/LangSwitch';
import { useLang } from '../i18n/useLang';
import { NAV, navFor } from './nav';

// Nhớ lựa chọn thu gọn khung trái giữa các lần mở trang
const PANEL_KEY = 'marlens-thu-gon-khung';
function readCollapsed() {
  try { return localStorage.getItem(PANEL_KEY) === '1'; } catch { return false; }
}

// Thanh điều hướng dạng cột biểu tượng (máy tính)
function Rail({ selected, onGo }) {
  const { lang, setLang, tr, tx } = useLang();
  return (
    <nav className="ml-rail" aria-label={tr('Điều hướng chính', 'Main navigation')}>
      <button type="button" className="ml-rail-brand" onClick={() => onGo('/ban-do')} aria-label="MarLens">
        <Logo size={36} />
        <span>MarLens</span>
      </button>
      <ul className="ml-rail-items">
        {NAV.map((i) => (
          <li key={i.key}>
            <Tooltip title={tx(i.label)} placement="right" mouseEnterDelay={0.35}>
              <button
                type="button"
                className={selected === i.key ? 'ml-rail-item is-active' : 'ml-rail-item'}
                aria-current={selected === i.key ? 'page' : undefined}
                aria-label={tx(i.label)}
                onClick={() => onGo(i.key)}
              >
                <i.Icon />
                <span>{tx(i.short)}</span>
              </button>
            </Tooltip>
          </li>
        ))}
      </ul>
      <div className="ml-rail-foot">
        <div className="ml-rail-lang" role="group" aria-label="Ngôn ngữ / Language">
          {[['vi', 'VI', 'Tiếng Việt'], ['en', 'EN', 'English']].map(([v, l, t]) => (
            <button key={v} type="button" title={t} aria-pressed={lang === v} className={lang === v ? 'is-active' : ''} onClick={() => setLang(v)}>{l}</button>
          ))}
        </div>
        <Tooltip
          placement="right"
          title={(
            <>
              <div>{tr('Nhóm 5 · Thương mại điện tử', 'Team 5 · E-commerce course')}</div>
              <div>{tr('Bản đồ nền: WeMap', 'Base map: WeMap')}</div>
            </>
          )}
        >
          <InfoCircleOutlined className="ml-rail-info" tabIndex={0} aria-label={tr('Thông tin nhóm', 'About the team')} />
        </Tooltip>
      </div>
    </nav>
  );
}

export default function AppLayout() {
  const { md } = Grid.useBreakpoint();
  const isDesktop = !!md;
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { tr, tx } = useLang();
  const current = navFor(pathname);
  const selected = current?.key;
  const panelW = current?.wide ? LAYOUT.panelWide : LAYOUT.panel;
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const hidePanel = isDesktop && collapsed;

  useEffect(() => {
    try { localStorage.setItem(PANEL_KEY, collapsed ? '1' : '0'); } catch { /* bỏ qua */ }
  }, [collapsed]);

  // Đổi màn hình thì mở lại khung trái để thấy nội dung màn mới
  const go = (key) => {
    if (key !== selected) setCollapsed(false);
    navigate(key);
  };

  const mapLeft = isDesktop ? LAYOUT.rail + (hidePanel ? 0 : panelW) : 0;

  return (
    <div className={isDesktop ? 'ml-app' : 'ml-app is-mobile'}>
      {/* Bản đồ: chỉ tạo một lần, giữ nguyên khi đổi màn hình */}
      <div
        className="ml-map-wrap"
        style={{
          left: mapLeft,
          // Điện thoại: dừng ở mép khung dưới để nút bản đồ không đè lên nội dung
          bottom: isDesktop ? 0 : `calc(44% + ${LAYOUT.tabBar - 14}px)`,
        }}
      >
        <MapView />
        <Legend />
        {!isDesktop && <LangSwitch className="ml-lang-float" />}
        {isDesktop && (
          <Tooltip title={hidePanel ? tr('Hiện khung thông tin', 'Show panel') : tr('Thu gọn để xem bản đồ rộng hơn', 'Collapse for a wider map')} placement="right">
            <button
              type="button"
              className="ml-panel-toggle"
              onClick={() => setCollapsed((v) => !v)}
              aria-label={hidePanel ? tr('Hiện khung thông tin', 'Show panel') : tr('Thu gọn khung thông tin', 'Collapse panel')}
              aria-expanded={!hidePanel}
            >
              {hidePanel ? <RightOutlined /> : <LeftOutlined />}
              {hidePanel && current && <span className="ml-panel-toggle-label">{tx(current.label)}</span>}
            </button>
          </Tooltip>
        )}
      </div>

      {isDesktop ? (
        <>
          <Rail selected={selected} onGo={go} />
          {/* Ẩn bằng display để màn hình vẫn giữ trạng thái và lớp bản đồ khi thu gọn */}
          <main className="ml-panel" style={{ left: LAYOUT.rail, width: panelW, display: hidePanel ? 'none' : undefined }}>
            <Outlet />
          </main>
        </>
      ) : (
        <>
          <main className="ml-panel is-sheet">
            <div className="ml-sheet-handle" aria-hidden="true" />
            <Outlet />
          </main>
          <nav className="ml-tabbar" aria-label={tr('Điều hướng chính', 'Main navigation')}>
            {NAV.map((i) => (
              <button
                key={i.key}
                type="button"
                className={selected === i.key ? 'is-active' : ''}
                aria-current={selected === i.key ? 'page' : undefined}
                aria-label={tx(i.label)}
                onClick={() => go(i.key)}
              >
                <i.Icon />
                <span>{tx(i.tab ?? i.short)}</span>
              </button>
            ))}
          </nav>
        </>
      )}
    </div>
  );
}
