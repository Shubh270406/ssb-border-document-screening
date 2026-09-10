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
    <div className={`w-full overflow-hidden border border-border rounded bg-surface ${className}`}>
      <div className="overflow-x-auto ios-scroll">
        <table className="w-full border-collapse text-left text-xs min-w-[650px]">
          <thead>
            <tr className="bg-surface-alt border-b border-border text-ink-secondary text-[10.5px] font-semibold uppercase tracking-[0.04em] sticky top-0 z-10 select-none">
              {columns.map((col) => (
                <th
                  key={col.key || col.label || col.header}
                  className={`py-2 px-3 whitespace-nowrap ${col.className || ''} ${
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
                  className="py-12 text-center text-ink-secondary text-xs"
                >
                  <div className="inline-flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-accent animate-ping" />
                    <span>Loading operational records…</span>
                  </div>
                </td>
              </tr>
            ) : data.length === 0 ? (
              <tr>
                <td
                  colSpan={columns.length}
                  className="py-12 text-center text-ink-secondary text-xs"
                >
                  {emptyMessage}
                </td>
              </tr>
            ) : (
              data.map((row, idx) => {
                const isSelected = selectedRowId && row[idKey] === selectedRowId;
                const isStriped = idx % 2 === 1;

                return (
                  <tr
                    key={row[idKey] || idx}
                    onClick={() => onRowClick && onRowClick(row)}
                    className={`h-[38px] transition-colors ${
                      isSelected
                        ? 'bg-accent-subtle font-medium text-ink'
                        : isStriped
                        ? 'bg-surface-alt hover:bg-[#F1F5F9]'
                        : 'bg-surface hover:bg-[#F1F5F9]'
                    } ${onRowClick ? 'cursor-pointer' : ''}`}
                  >
                    {columns.map((col) => (
                      <td
                        key={col.key || col.label || col.header}
                        className={`py-2 px-3 whitespace-nowrap text-ink ${col.className || ''} ${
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
