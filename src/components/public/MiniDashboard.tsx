import React from 'react';

export function MiniDashboard() {
  const tableRows = [
    { id: 'WO-0048', asset: 'HVAC Unit A3', loc: 'Block A', priority: 'High', pColor: '#EF4444', pBg: '#FEF2F2', status: 'In Progress', sColor: '#FF5B00', sBg: '#FFF7ED', assignee: 'J. Mwangi' },
    { id: 'WO-0047', asset: 'Generator Set B', loc: 'Plant Rm', priority: 'High', pColor: '#EF4444', pBg: '#FEF2F2', status: 'Overdue', sColor: '#EF4444', sBg: '#FEF2F2', assignee: 'A. Osei' },
    { id: 'WO-0046', asset: 'Pump Station 1', loc: 'Basement', priority: 'Medium', pColor: '#F59E0B', pBg: '#FFFBEB', status: 'Open', sColor: '#3B82F6', sBg: '#EFF6FF', assignee: 'K. Banda' },
    { id: 'WO-0045', asset: 'Lift Motor 3', loc: 'Core 2', priority: 'Low', pColor: '#22C55E', pBg: '#F0FDF4', status: 'Completed', sColor: '#22C55E', sBg: '#F0FDF4', assignee: 'T. Amara' },
    { id: 'WO-0044', asset: 'Fire Suppression', loc: 'Server Rm', priority: 'High', pColor: '#EF4444', pBg: '#FEF2F2', status: 'In Progress', sColor: '#FF5B00', sBg: '#FFF7ED', assignee: 'S. Nkosi' },
  ];

  const calDates = [
    [1, 2, 3, 4, 5, 6, 7],
    [8, 9, 10, 11, 12, 13, 14],
    [15, 16, 17, 18, 19, 20, 21],
    [22, 23, 24, 25, 26, 27, 28],
    [29, 30, 31, null, null, null, null],
  ];
  const pmDates = new Set([7, 14, 19, 21, 28]);

  return (
    <svg
      viewBox="0 0 1000 580"
      xmlns="http://www.w3.org/2000/svg"
      className="w-full h-auto"
      aria-label="ZemiFix CMMS full dashboard preview"
    >
      <rect x="0" y="0" width="1000" height="580" rx="14" fill="#0F172A" />
      <rect x="0" y="0" width="1000" height="36" rx="14" fill="#1E293B" />
      <rect x="0" y="22" width="1000" height="14" fill="#1E293B" />
      <circle cx="22" cy="18" r="6" fill="#EF4444" />
      <circle cx="40" cy="18" r="6" fill="#F59E0B" />
      <circle cx="58" cy="18" r="6" fill="#22C55E" />
      <rect x="150" y="8" width="280" height="20" rx="5" fill="#0F172A" />
      <text x="290" y="22" textAnchor="middle" fill="#64748B" fontSize="10" fontFamily="monospace">app.zemifix.com/work-orders</text>

      <rect x="0" y="36" width="160" height="544" fill="#0B1336" />
      <rect x="20" y="52" width="36" height="26" rx="6" fill="#FF5B00" />
      <text x="38" y="69" textAnchor="middle" fill="white" fontSize="13" fontWeight="800" fontFamily="sans-serif">ZF</text>
      <text x="66" y="58" fill="white" fontSize="11" fontWeight="700" fontFamily="sans-serif">Zemi</text>
      <text x="66" y="72" fill="#94A3B8" fontSize="10" fontFamily="sans-serif">Fix CMMS</text>

      {[
        { y: 100, label: 'Dashboard', active: false },
        { y: 128, label: 'Work Orders', active: true },
        { y: 156, label: 'Assets', active: false },
        { y: 184, label: 'Preventive PM', active: false },
        { y: 212, label: 'Inventory', active: false },
        { y: 240, label: 'Procurement', active: false },
        { y: 268, label: 'Reports', active: false },
      ].map((item, i) => (
        <g key={i}>
          <rect
            x="10" y={item.y} width="140" height="22"
            rx="6"
            fill={item.active ? '#FF5B00' : 'transparent'}
          />
          <rect x="18" y={item.y + 7} width="6" height="8" rx="1" fill={item.active ? 'white' : '#475569'} />
          <text
            x="32" y={item.y + 15}
            fill={item.active ? 'white' : '#94A3B8'}
            fontSize="10"
            fontWeight={item.active ? '600' : '400'}
            fontFamily="sans-serif"
          >
            {item.label}
          </text>
        </g>
      ))}

      <circle cx="30" cy="556" r="14" fill="#334155" />
      <text x="30" y="560" textAnchor="middle" fill="#E2E8F0" fontSize="9" fontWeight="700">JD</text>
      <text x="52" y="552" fill="white" fontSize="9" fontWeight="600" fontFamily="sans-serif">John Doe</text>
      <text x="52" y="564" fill="#94A3B8" fontSize="8" fontFamily="sans-serif">Admin</text>

      <rect x="160" y="36" width="840" height="544" fill="#F8FAFC" />
      <rect x="160" y="36" width="840" height="44" fill="white" stroke="#E2E8F0" strokeWidth="1" />
      <text x="178" y="62" fill="#0B1336" fontSize="14" fontWeight="700" fontFamily="sans-serif">Work Orders</text>
      <rect x="380" y="46" width="260" height="24" rx="6" fill="#F1F5F9" />
      <text x="396" y="62" fill="#94A3B8" fontSize="10" fontFamily="sans-serif">Search work orders...</text>
      <rect x="880" y="46" width="26" height="24" rx="6" fill="#F1F5F9" />
      <circle cx="895" cy="47" r="4" fill="#FF5B00" />
      <rect x="912" y="46" width="80" height="24" rx="6" fill="#F1F5F9" />
      <circle cx="926" cy="58" r="8" fill="#334155" />
      <text x="926" y="62" textAnchor="middle" fill="white" fontSize="7" fontWeight="700">JD</text>
      <text x="940" y="62" fill="#0B1336" fontSize="9" fontWeight="600" fontFamily="sans-serif">John D.</text>

      {[
        { x: 170, label: 'Total Assets', value: '1,240', sub: '+12 this month', color: '#3B82F6', iconColor: '#EFF6FF' },
        { x: 376, label: 'Open Work Orders', value: '48', sub: '6 high priority', color: '#FF5B00', iconColor: '#FFF7ED' },
        { x: 582, label: 'Scheduled PM', value: '12', sub: 'Next: Jan 14', color: '#22C55E', iconColor: '#F0FDF4' },
        { x: 788, label: 'Overdue', value: '7', sub: 'Needs attention', color: '#EF4444', iconColor: '#FEF2F2' },
      ].map((card, i) => (
        <g key={i}>
          <rect x={card.x} y="92" width="192" height="72" rx="10" fill="white" stroke="#E2E8F0" strokeWidth="1" />
          <rect x={card.x + 12} y="102" width="32" height="32" rx="8" fill={card.iconColor} />
          <rect x={card.x + 20} y="113" width="16" height="2" rx="1" fill={card.color} />
          <rect x={card.x + 20} y="118" width="10" height="2" rx="1" fill={card.color} />
          <rect x={card.x + 20} y="123" width="13" height="2" rx="1" fill={card.color} />
          <text x={card.x + 52} y="115" fill="#64748B" fontSize="9" fontFamily="sans-serif">{card.label}</text>
          <text x={card.x + 52} y="135" fill="#0B1336" fontSize="22" fontWeight="800" fontFamily="sans-serif">{card.value}</text>
          <text x={card.x + 12} y="156" fill="#94A3B8" fontSize="8" fontFamily="sans-serif">{card.sub}</text>
        </g>
      ))}

      <rect x="170" y="178" width="590" height="344" rx="10" fill="white" stroke="#E2E8F0" strokeWidth="1" />
      <text x="186" y="200" fill="#0B1336" fontSize="12" fontWeight="700" fontFamily="sans-serif">Work Orders</text>
      <rect x="170" y="208" width="590" height="24" fill="#F8FAFC" />
      {[
        { label: 'ID', x: 184 },
        { label: 'Asset Name', x: 262 },
        { label: 'Location', x: 388 },
        { label: 'Priority', x: 468 },
        { label: 'Status', x: 548 },
        { label: 'Assignee', x: 636 },
      ].map((h, i) => (
        <text key={i} x={h.x} y="224" fill="#94A3B8" fontSize="9" fontWeight="600" fontFamily="sans-serif">{h.label}</text>
      ))}
      {tableRows.map((row, i) => (
        <g key={i}>
          <rect x="170" y={232 + i * 54} width="590" height="54" fill={i % 2 === 0 ? 'white' : '#FAFAFA'} />
          <rect x="170" y={232 + i * 54 + 53} width="590" height="1" fill="#F1F5F9" />
          <text x="184" y={232 + i * 54 + 22} fill="#6366F1" fontSize="9" fontFamily="monospace" fontWeight="600">{row.id}</text>
          <text x="184" y={232 + i * 54 + 36} fill="#94A3B8" fontSize="8" fontFamily="sans-serif">Work Order</text>
          <text x="262" y={232 + i * 54 + 22} fill="#0B1336" fontSize="9" fontWeight="600" fontFamily="sans-serif">{row.asset}</text>
          <text x="262" y={232 + i * 54 + 36} fill="#94A3B8" fontSize="8" fontFamily="sans-serif">Equipment</text>
          <text x="388" y={232 + i * 54 + 22} fill="#475569" fontSize="9" fontFamily="sans-serif">{row.loc}</text>
          <rect x="460" y={232 + i * 54 + 10} width="56" height="16" rx="8" fill={row.pBg} />
          <text x="488" y={232 + i * 54 + 22} textAnchor="middle" fill={row.pColor} fontSize="8" fontWeight="700" fontFamily="sans-serif">{row.priority}</text>
          <rect x="538" y={232 + i * 54 + 10} width="72" height="16" rx="8" fill={row.sBg} />
          <text x="574" y={232 + i * 54 + 22} textAnchor="middle" fill={row.sColor} fontSize="8" fontWeight="700" fontFamily="sans-serif">{row.status}</text>
          <text x="636" y={232 + i * 54 + 22} fill="#475569" fontSize="9" fontFamily="sans-serif">{row.assignee}</text>
        </g>
      ))}

      <rect x="772" y="178" width="216" height="344" rx="10" fill="white" stroke="#E2E8F0" strokeWidth="1" />
      <text x="788" y="200" fill="#0B1336" fontSize="11" fontWeight="700" fontFamily="sans-serif">PM Schedule</text>
      <text x="788" y="216" fill="#94A3B8" fontSize="9" fontFamily="sans-serif">January 2025</text>
      {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => (
        <text key={i} x={788 + i * 28} y="234" fill="#94A3B8" fontSize="9" fontWeight="600" fontFamily="sans-serif" textAnchor="middle">{d}</text>
      ))}
      {calDates.map((week, wi) =>
        week.map((day, di) => {
          if (!day) return null;
          const cx = 788 + di * 28;
          const cy = 252 + wi * 28;
          const isToday = day === 15;
          const isPm = pmDates.has(day);
          return (
            <g key={`${wi}-${di}`}>
              {isToday && <circle cx={cx} cy={cy - 5} r="11" fill="#0B1336" />}
              {isPm && !isToday && <circle cx={cx} cy={cy - 5} r="11" fill="#FF5B00" opacity="0.15" />}
              <text
                x={cx} y={cy}
                textAnchor="middle"
                fill={isToday ? 'white' : isPm ? '#FF5B00' : '#475569'}
                fontSize="10"
                fontWeight={isToday || isPm ? '700' : '400'}
                fontFamily="sans-serif"
              >
                {day}
              </text>
            </g>
          );
        })
      )}
      <circle cx="788" cy="400" r="5" fill="#FF5B00" opacity="0.3" />
      <circle cx="788" cy="400" r="3" fill="#FF5B00" />
      <text x="800" y="404" fill="#475569" fontSize="9" fontFamily="sans-serif">PM Due</text>
      <text x="788" y="428" fill="#0B1336" fontSize="10" fontWeight="700" fontFamily="sans-serif">Upcoming</text>
      {[
        { date: 'Jan 7', label: 'HVAC Filter PM', color: '#FF5B00' },
        { date: 'Jan 14', label: 'Generator Check', color: '#FF5B00' },
        { date: 'Jan 19', label: 'Pump Inspection', color: '#3B82F6' },
      ].map((item, i) => (
        <g key={i}>
          <rect x="788" y={440 + i * 34} width="4" height="22" rx="2" fill={item.color} />
          <text x="800" y={450 + i * 34} fill="#0B1336" fontSize="9" fontWeight="600" fontFamily="sans-serif">{item.label}</text>
          <text x="800" y={462 + i * 34} fill="#94A3B8" fontSize="8" fontFamily="sans-serif">{item.date}</text>
        </g>
      ))}
    </svg>
  );
}
