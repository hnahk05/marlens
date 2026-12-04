import { Card, Switch } from 'antd';

const ROWS = [
  { key: 'provinces', label: 'Ranh giới tỉnh' },
  { key: 'wards', label: 'Xã/phường' },
];

// Bảng bật/tắt lớp. visible = { provinces: bool, wards: bool }
export default function LayerPanel({ visible, onChange }) {
  return (
    <Card size="small" title="Lớp bản đồ">
      {ROWS.map((r) => (
        <div key={r.key} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '4px 0' }}>
          <span>{r.label}</span>
          <Switch size="small" checked={visible[r.key]} onChange={(v) => onChange(r.key, v)} />
        </div>
      ))}
    </Card>
  );
}