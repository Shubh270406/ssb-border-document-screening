import React from 'react';

export default function WorkstationTable({
  columns = [],
  data = [],
  loading = false,
  emptyMessage = 'No records match active criteria.',
  onRowClick,
  selectedRowId,
  idKey = 'id',
  className = '',
}) {
  return (
    <div className={`w-full overflow-hidden border border-border rounded-[8px] bg-surface ${className}`}>
      <div className="overflow-x-auto ios-scroll">
        <table className="w-full border-collapse text-left text-xs min-w-[720px]">
          <thead>
            <tr className="bg-surface-secondary border-b border-border text-text-secondary text-[10.5px] font-mono font-bold uppercase tracking-wider sticky top-0 z-10 select-none">
              {columns.map((col) => (
                <th
                  key={col.key || col.label || col.header}
                  className={`py-2.5 px-3.5 whitespace-nowrap ${col.className || ''} ${
                    col.align === 'right' ? 'text-right' : col.align === 'center' ? 'text-center' : 'text-left'
                  }`}
                  style={col.width ? { width: col.width } : undefined}
                >
                  {col.label || col.header}
                </th>
              ))}
            </tr>
          </thead>

          <tbody className="divide-y divide-border">
            {loading ? (
              <tr>
                <td
                  colSpan={columns.length}
                  className="py-12 text-center text-text-secondary text-xs"
                >
                  <div className="inline-flex items-center gap-2 font-mono">
                    <span className="w-2 h-2 rounded-full bg-blue animate-ping" />
                    <span>Loading operational records…</span>
                  </div>
                </td>
              </tr>
            ) : data.length === 0 ? (
              <tr>
                <td
                  colSpan={columns.length}
                  className="py-12 text-center text-text-muted text-xs font-mono"
                >
                  {emptyMessage}
                </td>
              </tr>
            ) : (
              data.map((row, idx) => {
                const isSelected = selectedRowId && row[idKey] === selectedRowId;

                return (
                  <tr
                    key={row[idKey] || idx}
                    onClick={() => onRowClick && onRowClick(row)}
                    className={`h-[52px] transition-colors ${
                      isSelected
                        ? 'bg-[#E8F0F8] dark:bg-[#1D2A3B] font-medium text-text-primary'
                        : 'bg-surface hover:bg-[#F5F8FB] dark:hover:bg-[#172232] text-text-primary'
                    } ${onRowClick ? 'cursor-pointer' : ''}`}
                  >
                    {columns.map((col) => (
                      <td
                        key={col.key || col.label || col.header}
                        className={`py-2.5 px-3.5 whitespace-nowrap ${col.className || ''} ${
                          col.align === 'right' ? 'text-right' : col.align === 'center' ? 'text-center' : 'text-left'
                        }`}
                      >
                        {col.render ? col.render(row, idx) : row[col.key] ?? '—'}
                      </td>
                    ))}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
