import React, { useState, useMemo, useEffect, useRef } from 'react';
import { ArrowUpDown, ArrowUp, ArrowDown, MoreHorizontal } from 'lucide-react';
import { EmptyState } from './EmptyState';

export interface DataTableColumn<T> {
  key: string;
  header: string;
  align?: 'left' | 'right';
  width?: string;
  sortable?: boolean;
  sortValue?: (row: T) => string | number;
  render: (row: T) => React.ReactNode;
}

export interface DataTableAction<T> {
  label: string;
  onClick: (row: T) => void;
  danger?: boolean;
  hidden?: (row: T) => boolean;
}

interface DataTableProps<T> {
  rows: T[];
  columns: DataTableColumn<T>[];
  rowKey: (row: T) => string;
  actions?: DataTableAction<T>[];
  onRowClick?: (row: T) => void;
  emptyTitle?: string;
  emptyDescription?: string;
  maxHeight?: string;
}

export function DataTable<T>({
  rows,
  columns,
  rowKey,
  actions,
  onRowClick,
  emptyTitle = 'No records found',
  emptyDescription,
  maxHeight = 'calc(100vh - 260px)',
}: DataTableProps<T>) {
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const tableRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (tableRef.current && !tableRef.current.contains(e.target as Node)) {
        setOpenMenuId(null);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenuId(null);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, []);

  const sortedRows = useMemo(() => {
    if (!sortKey) return rows;
    const col = columns.find((c) => c.key === sortKey);
    if (!col || !col.sortValue) return rows;
    const getter = col.sortValue;
    return [...rows].sort((a, b) => {
      const va = getter(a);
      const vb = getter(b);
      if (va < vb) return sortDir === 'asc' ? -1 : 1;
      if (va > vb) return sortDir === 'asc' ? 1 : -1;
      return 0;
    });
  }, [rows, columns, sortKey, sortDir]);

  const toggleSort = (col: DataTableColumn<T>) => {
    if (!col.sortable || !col.sortValue) return;
    if (sortKey === col.key) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(col.key);
      setSortDir('asc');
    }
  };

  if (rows.length === 0) {
    return <EmptyState title={emptyTitle} description={emptyDescription} />;
  }

  return (
    <div
      ref={tableRef}
      className="border overflow-y-auto overflow-x-hidden"
      style={{
        backgroundColor: 'var(--p-surface)',
        borderColor: 'var(--p-border)',
        borderRadius: 'var(--p-radius-md)',
        boxShadow: 'var(--p-shadow-sm)',
        maxHeight,
      }}
    >
      <table className="w-full border-collapse text-left text-sm" style={{ tableLayout: 'fixed', width: '100%' }}>
        <thead>
          <tr
            className="border-b"
            style={{
              backgroundColor: 'var(--p-table-header-bg)',
              borderColor: 'var(--p-border-strong)',
            }}
          >
            {columns.map((col) => {
              const isSorted = sortKey === col.key;
              return (
                <th
                  key={col.key}
                  style={{
                    width: col.width,
                    color: 'var(--p-text)',
                    backgroundColor: 'var(--p-table-header-bg)',
                    borderColor: 'var(--p-border-strong)',
                  }}
                  className={`sticky top-0 z-10 px-3 py-2.5 text-xs font-semibold border-b select-none whitespace-nowrap ${
                    col.align === 'right' ? 'text-right' : 'text-left'
                  }`}
                >
                  {col.sortable && col.sortValue ? (
                    <button
                      type="button"
                      onClick={() => toggleSort(col)}
                      className="inline-flex items-center gap-1 hover:opacity-80 cursor-pointer"
                    >
                      <span>{col.header}</span>
                      {isSorted ? (
                        sortDir === 'asc' ? (
                          <ArrowUp className="w-3 h-3" />
                        ) : (
                          <ArrowDown className="w-3 h-3" />
                        )
                      ) : (
                        <ArrowUpDown className="w-3 h-3 opacity-50" />
                      )}
                    </button>
                  ) : (
                    col.header
                  )}
                </th>
              );
            })}
            {actions && actions.length > 0 && (
              <th
                className="sticky top-0 z-10 w-10 px-2 py-2.5 text-right text-xs font-semibold border-b"
                style={{
                  color: 'var(--p-text)',
                  backgroundColor: 'var(--p-table-header-bg)',
                  borderColor: 'var(--p-border-strong)',
                }}
              >
                <span className="sr-only">Actions</span>
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {sortedRows.map((row) => {
            const id = rowKey(row);
            const visibleActions = actions?.filter((a) => !a.hidden?.(row)) || [];
            const menuOpen = openMenuId === id;

            return (
              <tr
                key={id}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                className={`border-b last:border-b-0 transition-colors ${
                  onRowClick ? 'cursor-pointer hover:bg-[var(--p-row-hover)]' : 'hover:bg-[var(--p-row-hover)]'
                }`}
                style={{ borderColor: 'var(--p-border)' }}
              >
                {columns.map((col) => (
                  <td
                    key={col.key}
                    className={`px-4 py-3 align-middle ${
                      col.align === 'right' ? 'text-right' : 'text-left'
                    }`}
                    style={{ color: 'var(--portal-text)' }}
                  >
                    {col.render(row)}
                  </td>
                ))}
                {actions && actions.length > 0 && (
                  <td
                    className="px-3 py-3 text-right align-middle relative"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {visibleActions.length > 0 && (
                      <div className="inline-block relative">
                        <button
                          type="button"
                          aria-label="Row actions"
                          aria-expanded={menuOpen}
                          onClick={() => setOpenMenuId(menuOpen ? null : id)}
                          className="p-1.5 border transition-colors cursor-pointer"
                          style={{
                            borderRadius: 'var(--portal-radius-sm)',
                            borderColor: menuOpen ? 'var(--portal-border-strong)' : 'transparent',
                            color: 'var(--portal-text-muted)',
                            backgroundColor: menuOpen ? 'var(--portal-surface-subtle)' : 'transparent',
                          }}
                        >
                          <MoreHorizontal className="w-4 h-4" />
                        </button>

                        {menuOpen && (
                          <div
                            className="absolute right-0 mt-1 w-44 border py-1 z-30 text-left"
                            style={{
                              backgroundColor: 'var(--portal-surface)',
                              borderColor: 'var(--portal-border)',
                              borderRadius: 'var(--portal-radius-md)',
                              boxShadow: 'var(--portal-shadow-menu)',
                            }}
                          >
                            {visibleActions.map((act) => (
                              <button
                                key={act.label}
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  act.onClick(row);
                                }}
                                className="w-full text-left px-3 py-1.5 text-xs font-medium hover:bg-[var(--portal-surface-subtle)] transition-colors cursor-pointer"
                                style={{
                                  color: act.danger ? 'var(--portal-status-danger)' : 'var(--portal-text)',
                                }}
                              >
                                {act.label}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
