import type { ActivityBarDatum, DetailFilterTab } from "@/lib/workload-chart";

interface WorkloadActivityChartProps {
  data: ActivityBarDatum[];
  mode: "REQUEST" | "RECAP";
  filter: DetailFilterTab;
}

/**
 * Compact, zero-dependency horizontal bar chart displaying workload distribution by activity type.
 */
export function WorkloadActivityChart({ data, mode, filter }: WorkloadActivityChartProps) {
  const maxTotal = Math.max(1, ...data.map((d) => d.total));
  const grandTotal = data.reduce((sum, d) => sum + d.total, 0);

  return (
    <div className="space-y-3 min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-xs font-bold text-[var(--text-main)]">Distribusi Jenis Kegiatan</h3>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-[11px] text-[var(--text-muted)]">
          {mode === "REQUEST" && filter === "ALL" && (
            <>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-[var(--st-prog-dot)]" />
                Belum Selesai
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-[var(--st-done-dot)]" />
                Selesai
              </span>
            </>
          )}
          {mode === "REQUEST" && filter === "UNFINISHED" && (
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[var(--st-prog-dot)]" />
              Belum Selesai
            </span>
          )}
          {mode === "REQUEST" && filter === "DONE" && (
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[var(--st-done-dot)]" />
              Selesai
            </span>
          )}
          {mode === "RECAP" && (
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[var(--accent)]" />
              Rekapan
            </span>
          )}
        </div>
      </div>

      {data.length === 0 ? (
        <div className="h-40 rounded-xl border border-dashed border-[var(--border-subtle)] flex items-center justify-center px-4 text-center text-xs text-[var(--text-muted)]">
          Belum ada data jenis kegiatan untuk ditampilkan.
        </div>
      ) : (
        <div className="space-y-2.5">
          {data.map((d) => {
            const sharePct = grandTotal > 0 ? Math.round((d.total / grandTotal) * 100) : 0;
            let tooltip = `${d.label} — Jumlah: ${d.total} (${sharePct}%)`;
            if (mode === "REQUEST") {
              if (filter === "ALL") {
                tooltip = `${d.label} — Total: ${d.total} (${sharePct}%, Belum Selesai: ${d.unfinished}, Selesai: ${d.done})`;
              } else if (filter === "UNFINISHED") {
                tooltip = `${d.label} — Belum Selesai: ${d.total} (${sharePct}%)`;
              } else {
                tooltip = `${d.label} — Selesai: ${d.total} (${sharePct}%)`;
              }
            }

            return (
              <div key={d.label} title={tooltip} className="flex items-center gap-3">
                <span
                  title={d.label}
                  className="w-28 sm:w-32 text-xs font-medium text-[var(--text-main)] truncate shrink-0"
                >
                  {d.label}
                </span>

                <div className="flex-1 h-5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)]/60 overflow-hidden flex">
                  {mode === "REQUEST" ? (
                    filter === "ALL" ? (
                      <>
                        {d.unfinished > 0 && (
                          <div
                            style={{ width: `${(d.unfinished / maxTotal) * 100}%` }}
                            className="h-full bg-[var(--st-prog-dot)] transition-all"
                          />
                        )}
                        {d.done > 0 && (
                          <div
                            style={{ width: `${(d.done / maxTotal) * 100}%` }}
                            className="h-full bg-[var(--st-done-dot)] transition-all"
                          />
                        )}
                      </>
                    ) : filter === "UNFINISHED" ? (
                      d.total > 0 && (
                        <div
                          style={{ width: `${(d.total / maxTotal) * 100}%` }}
                          className="h-full bg-[var(--st-prog-dot)] transition-all"
                        />
                      )
                    ) : (
                      d.total > 0 && (
                        <div
                          style={{ width: `${(d.total / maxTotal) * 100}%` }}
                          className="h-full bg-[var(--st-done-dot)] transition-all"
                        />
                      )
                    )
                  ) : (
                    d.total > 0 && (
                      <div
                        style={{ width: `${(d.total / maxTotal) * 100}%` }}
                        className="h-full bg-[var(--accent)] transition-all"
                      />
                    )
                  )}
                </div>

                {mode === "REQUEST" && filter === "ALL" ? (
                  <span className="w-32 whitespace-nowrap text-right text-[11px] font-mono text-[var(--text-muted)] shrink-0 tabular-nums">
                    <strong className="text-[var(--st-prog-text)]">{d.unfinished}</strong>
                    {" / "}
                    <strong className="text-[var(--st-done-text)]">{d.done}</strong>{" "}
                    <span className="text-[var(--text-subtle)]">
                      ({d.total} · {sharePct}%)
                    </span>
                  </span>
                ) : (
                  <span className="w-20 whitespace-nowrap text-right text-[11px] font-mono text-[var(--text-muted)] shrink-0 tabular-nums">
                    <strong className="text-[var(--text-main)]">{d.total}</strong>{" "}
                    <span className="text-[var(--text-subtle)]">({sharePct}%)</span>
                  </span>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
