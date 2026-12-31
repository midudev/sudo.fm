import { useMemo, useState, type ReactNode } from 'react'

export interface Column<T> {
  id: string
  label: string
  numeric?: boolean
  sort: (row: T) => number | string
  render: (row: T) => ReactNode
}

interface Props<T> {
  caption: string
  rows: readonly T[]
  columns: readonly Column<T>[]
  rowKey: (row: T) => string
  initialSort: { id: string; direction: 'asc' | 'desc' }
}

/** A plain table where every column header sorts (click again to reverse). */
export const SortableTable = <T,>({ caption, rows, columns, rowKey, initialSort }: Props<T>) => {
  const [sort, setSort] = useState(initialSort)

  const sorted = useMemo(() => {
    const column = columns.find((c) => c.id === sort.id) ?? columns[0]!
    const factor = sort.direction === 'asc' ? 1 : -1
    return [...rows].sort((a, b) => {
      const x = column.sort(a)
      const y = column.sort(b)
      return (typeof x === 'string' && typeof y === 'string' ? x.localeCompare(y) : Number(x) - Number(y)) * factor
    })
  }, [rows, columns, sort])

  const toggle = (column: Column<T>) =>
    setSort((s) =>
      s.id === column.id ? { id: s.id, direction: s.direction === 'asc' ? 'desc' : 'asc' } : { id: column.id, direction: column.numeric ? 'desc' : 'asc' },
    )

  return (
    <div className="table-wrap">
      <table className="data">
        <caption className="sr-only">{caption}, ordenable por cualquier columna</caption>
        <thead>
          <tr>
            {columns.map((column) => {
              const active = sort.id === column.id
              return (
                <th
                  key={column.id}
                  scope="col"
                  className={column.numeric ? 'num' : undefined}
                  aria-sort={active ? (sort.direction === 'asc' ? 'ascending' : 'descending') : 'none'}
                >
                  <button type="button" onClick={() => toggle(column)}>
                    {column.label}
                    <span className="sort-mark" aria-hidden="true">
                      {active ? (sort.direction === 'asc' ? '↑' : '↓') : ''}
                    </span>
                  </button>
                </th>
              )
            })}
          </tr>
        </thead>
        <tbody>
          {sorted.map((row) => (
            <tr key={rowKey(row)}>
              {columns.map((column) => (
                <td key={column.id} className={column.numeric ? 'num' : undefined}>
                  {column.render(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
