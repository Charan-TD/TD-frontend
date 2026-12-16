"use client";

import type { CSSProperties } from "react";

/** A single shimmering placeholder bar. */
export function Skeleton({ width = "100%", height = 12, style }: { width?: number | string; height?: number; style?: CSSProperties }) {
  return <span className="skeleton" style={{ width, height, ...style }} aria-hidden="true" />;
}

/** Placeholder rows shaped like a data table while it loads. */
export function SkeletonTable({ columns, rows = 6 }: { columns: string[]; rows?: number }) {
  return (
    <div className="td-table-scroll" role="status" aria-busy="true" aria-label="Loading results">
      <table className="td-table td-skeleton-table">
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column}>{column === "Actions" ? <span className="td-sr">Actions</span> : column}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: rows }, (_, row) => (
            <tr key={row}>
              {columns.map((column, col) => (
                <td key={column}>
                  <Skeleton width={col === 0 ? "70%" : `${45 + ((row * 7 + col * 13) % 35)}%`} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Placeholder cards for the restaurant approval grid. */
export function SkeletonApprovalCards() {
  return (
    <div className="td-approval-grid" role="status" aria-busy="true" aria-label="Loading approval requests">
      {Array.from({ length: 4 }, (_, index) => (
        <article className="td-approval-card td-approval-skeleton" key={index}>
          <header><Skeleton width={36} height={36} style={{ borderRadius: "50%", flexShrink: 0 }} /><span><Skeleton width="70%" height={14} /><Skeleton width="50%" height={10} /></span></header>
          <dl>{Array.from({ length: 3 }, (_, row) => <div key={row}><Skeleton width="25%" /><Skeleton width="55%" /></div>)}</dl>
          <footer><Skeleton width={70} height={30} /><Skeleton width={80} height={30} /></footer>
        </article>
      ))}
    </div>
  );
}
