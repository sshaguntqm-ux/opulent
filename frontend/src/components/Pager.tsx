interface Props { page: number; total: number; limit: number; noun: string; loading?: boolean; onPage: (p: number) => void }

/** The one pagination bar used by every list. */
export default function Pager({ page, total, limit, noun, loading, onPage }: Props) {
  const pages = Math.max(1, Math.ceil(total / limit));
  return (
    <div className="pagination">
      <span className="cell-sub">{total} {noun}{total === 1 ? "" : "s"}{loading ? " · updating…" : ""}</span>
      <div>
        <button type="button" className="secondary-button small" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</button>
        <span className="page-indicator">Page {page} of {pages}</span>
        <button type="button" className="secondary-button small" disabled={page >= pages} onClick={() => onPage(page + 1)}>Next</button>
      </div>
    </div>
  );
}
