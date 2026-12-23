import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import BulkApproveDialog from "../components/BulkApproveDialog";
import EditBillDialog from "../components/EditBillDialog";
import RejectBillDialog from "../components/RejectBillDialog";
import { formatDate, formatPercent, formatRupees } from "../format";
import {
  approveBill,
  approveBills,
  editBill,
  getTodaysBills,
  rejectBill,
  type Bill,
  type BillLine,
  type RiskFlag,
} from "../mock-api";
import { errorKey } from "../state/errors";
import { useLoad } from "../state/useLoad";
import { useSaves } from "../state/useSaves";

type FilterKey = "all" | "pending" | "risky" | "approved" | "rejected";

const HIGH_RISK_FLAGS = new Set<RiskFlag>(["possible_duplicate", "low_confidence"]);

export default function BillsScreen() {
  const { t } = useTranslation();
  const { state, reload, update } = useLoad(getTodaysBills);
  const saves = useSaves();

  const [filter, setFilter] = useState<FilterKey>("all");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [editingBill, setEditingBill] = useState<Bill | null>(null);
  const [rejectingBill, setRejectingBill] = useState<Bill | null>(null);
  const [bulkConfirmOpen, setBulkConfirmOpen] = useState(false);

  const bills = state.status === "ready" ? state.data : [];

  const counts = useMemo(() => {
    let pending = 0;
    let risky = 0;
    let approved = 0;
    let rejected = 0;
    let pendingTotal = 0;

    for (const b of bills) {
      if (b.status === "pending") {
        pending += 1;
        pendingTotal += b.total;
        if (b.ai.riskFlags.length > 0) risky += 1;
      } else if (b.status === "approved") {
        approved += 1;
      } else if (b.status === "rejected") {
        rejected += 1;
      }
    }
    return { all: bills.length, pending, risky, approved, rejected, pendingTotal };
  }, [bills]);

  const filteredBills = useMemo(() => {
    return bills.filter((b) => {
      if (filter === "pending") return b.status === "pending";
      if (filter === "risky") return b.status === "pending" && b.ai.riskFlags.length > 0;
      if (filter === "approved") return b.status === "approved";
      if (filter === "rejected") return b.status === "rejected";
      return true;
    });
  }, [bills, filter]);

  const selectableVisibleBills = useMemo(
    () => filteredBills.filter((b) => b.status === "pending" && !saves.isBusy(b.id)),
    [filteredBills, saves],
  );

  const selectedBills = useMemo(
    () => bills.filter((b) => b.status === "pending" && selectedIds.has(b.id)),
    [bills, selectedIds],
  );

  const patchBill = (updated: Bill) => {
    update((list) => list.map((b) => (b.id === updated.id ? updated : b)));
    setSelectedIds((prev) => {
      if (!prev.has(updated.id) || updated.status === "pending") return prev;
      const next = new Set(prev);
      next.delete(updated.id);
      return next;
    });
  };

  const handleApprove = (bill: Bill) => {
    void saves.run(bill.id, async () => {
      const updated = await approveBill(bill.id);
      patchBill(updated);
      return updated;
    });
  };

  const handleReject = (billId: string, reason: string) => {
    void saves.run(billId, async () => {
      const updated = await rejectBill(billId, reason);
      patchBill(updated);
      return updated;
    });
  };

  const handleEdit = (billId: string, changes: { lines: BillLine[]; discount: number }) => {
    void saves.run(billId, async () => {
      const updated = await editBill(billId, changes);
      patchBill(updated);
      return updated;
    });
  };

  const handleBulkApprove = () => {
    const ids = selectedBills.map((b) => b.id);
    if (ids.length === 0) return;

    setSelectedIds((prev) => {
      const next = new Set(prev);
      for (const id of ids) next.delete(id);
      return next;
    });

    void saves.runBulk(
      ids,
      (validIds) => approveBills(validIds),
      (id) => async () => {
        const updated = await approveBill(id);
        patchBill(updated);
        return updated;
      },
      (res) => {
        patchBill(res.bill);
      },
    );
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const allVisibleSelected =
    selectableVisibleBills.length > 0 &&
    selectableVisibleBills.every((b) => selectedIds.has(b.id));

  const toggleSelectAllVisible = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allVisibleSelected) {
        for (const b of selectableVisibleBills) next.delete(b.id);
      } else {
        for (const b of selectableVisibleBills) next.add(b.id);
      }
      return next;
    });
  };

  if (state.status === "loading") {
    return (
      <div className="state-box" role="status" aria-live="polite">
        <p>{t("common.loading")}</p>
      </div>
    );
  }

  if (state.status === "error") {
    return (
      <div className="state-box state-error" role="alert">
        <p>{t("bills.loadError")}</p>
        <button type="button" className="btn btn-primary" onClick={reload}>
          {t("common.retry")}
        </button>
      </div>
    );
  }

  if (bills.length === 0) {
    return (
      <div className="state-box">
        <p>{t("bills.empty")}</p>
      </div>
    );
  }

  return (
    <div className="screen">
      <section className="summary-grid" aria-label={t("nav.bills")}>
        <div className="summary-card">
          <span className="summary-label">{t("bills.summary.pending")}</span>
          <strong className="summary-value num">{counts.pending}</strong>
        </div>
        <div className={`summary-card ${counts.risky > 0 ? "summary-card-warn" : ""}`}>
          <span className="summary-label">{t("bills.summary.risky")}</span>
          <strong className="summary-value num">{counts.risky}</strong>
        </div>
        <div className="summary-card">
          <span className="summary-label">{t("bills.summary.approved")}</span>
          <strong className="summary-value num">{counts.approved}</strong>
        </div>
        <div className="summary-card">
          <span className="summary-label">{t("bills.summary.rejected")}</span>
          <strong className="summary-value num">{counts.rejected}</strong>
        </div>
        <div className="summary-card">
          <span className="summary-label">{t("bills.summary.pendingTotal")}</span>
          <strong className="summary-value num">{formatRupees(counts.pendingTotal)}</strong>
        </div>
      </section>

      {saves.failedIds.length > 0 ? (
        <div className="alert alert-error banner-row" role="alert">
          <span>
            {t("bills.failedBanner", {
              count: saves.failedIds.length,
              ids: saves.failedIds.join(", "),
            })}
          </span>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => void saves.retryAll()}
          >
            {t("bills.retryFailed", { count: saves.failedIds.length })}
          </button>
        </div>
      ) : null}

      {counts.pending === 0 ? (
        <div className="alert alert-success" role="status">
          {t("bills.allReviewed")}
        </div>
      ) : null}

      <div className="toolbar" role="region" aria-label={t("bills.filters.label")}>
        <div className="filter-pills">
          {(["all", "pending", "risky", "approved", "rejected"] as const).map((key) => (
            <button
              key={key}
              type="button"
              className={`btn btn-filter ${filter === key ? "is-active" : ""}`}
              aria-pressed={filter === key}
              onClick={() => setFilter(key)}
            >
              {t(`bills.filters.${key}`, { count: counts[key] })}
            </button>
          ))}
        </div>

        {selectableVisibleBills.length > 0 ? (
          <label className="select-all-label">
            <input
              type="checkbox"
              checked={allVisibleSelected}
              onChange={toggleSelectAllVisible}
            />
            <span>
              {t("bills.selection.selectAllPending", { count: selectableVisibleBills.length })}
            </span>
          </label>
        ) : null}
      </div>

      {filteredBills.length === 0 ? (
        <div className="state-box">
          <p>{t("bills.noMatches")}</p>
        </div>
      ) : (
        <ul className="card-list">
          {filteredBills.map((bill) => {
            const busy = saves.isBusy(bill.id);
            const saveState = saves.states[bill.id];
            const failed = saveState?.status === "failed" ? saveState.error : null;
            const isRisky = bill.ai.riskFlags.length > 0;
            const isHighRisk = bill.ai.riskFlags.some((f) => HIGH_RISK_FLAGS.has(f));
            const isPending = bill.status === "pending";
            const isSelected = selectedIds.has(bill.id);
            const subtotal = bill.lines.reduce((s, l) => s + l.quantity * l.unitPrice, 0);

            return (
              <li
                key={bill.id}
                className={[
                  "bill-card",
                  isPending && isRisky ? "is-risky" : "",
                  isPending && isHighRisk ? "is-high-risk" : "",
                  bill.status === "approved" ? "is-approved" : "",
                  bill.status === "rejected" ? "is-rejected" : "",
                  isSelected ? "is-selected" : "",
                ]
                  .filter(Boolean)
                  .join(" ")}
              >
                <div className="bill-card-top">
                  <div className="bill-identity">
                    {isPending ? (
                      <label className="checkbox-wrap">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          disabled={busy}
                          onChange={() => toggleSelect(bill.id)}
                          aria-label={t("bills.selection.selectBill", {
                            id: bill.id,
                            patient: bill.patient.name,
                          })}
                        />
                      </label>
                    ) : null}

                    <div>
                      <div className="bill-title-row">
                        <span className="bill-id">{bill.id}</span>
                        <h2 className="patient-name">{bill.patient.name}</h2>
                        <span className="muted-meta">
                          {t("bills.patient.age", { age: bill.patient.age })}
                        </span>
                        {bill.patient.phone ? (
                          <span className="muted-meta">{bill.patient.phone}</span>
                        ) : (
                          <span className="badge badge-warn">{t("bills.patient.noPhone")}</span>
                        )}
                      </div>
                      <p className="bill-meta">
                        <span>{bill.doctor}</span>
                        <span aria-hidden="true">·</span>
                        <span>{t(`bills.visitType.${bill.visitType}`)}</span>
                        {bill.previousVisitDate ? (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>
                              {t("bills.visitType.previousVisit", {
                                date: formatDate(bill.previousVisitDate),
                              })}
                            </span>
                          </>
                        ) : null}
                        <span aria-hidden="true">·</span>
                        <span>{t(`bills.payment.${bill.paymentMode}`)}</span>
                      </p>
                    </div>
                  </div>

                  <div className="bill-status-area">
                    <span className={`status-pill status-${bill.status}`}>
                      {t(`bills.status.${bill.status}`)}
                    </span>
                    <strong className="bill-total num">{formatRupees(bill.total)}</strong>
                  </div>
                </div>

                {isRisky ? (
                  <div className="risk-row">
                    {bill.ai.riskFlags.map((flag) => (
                      <span
                        key={flag}
                        className={`badge ${
                          HIGH_RISK_FLAGS.has(flag) ? "badge-danger" : "badge-warn"
                        }`}
                      >
                        {t(`bills.risk.${flag}`)}
                      </span>
                    ))}
                  </div>
                ) : null}

                <div className="ai-note">
                  <div className="ai-note-header">
                    <span
                      className={`confidence-pill ${
                        bill.ai.confidence < 0.6
                          ? "conf-low"
                          : bill.ai.confidence < 0.85
                            ? "conf-med"
                            : "conf-high"
                      }`}
                    >
                      {t("bills.ai.confidence", {
                        percent: formatPercent(bill.ai.confidence),
                      })}
                    </span>
                    {bill.ai.appliedRuleIds.length > 0 ? (
                      <span className="applied-rules">
                        {t("bills.ai.appliedRules")}{" "}
                        {bill.ai.appliedRuleIds.map((rId) => (
                          <code key={rId} className="rule-chip">
                            {rId}
                          </code>
                        ))}
                      </span>
                    ) : null}
                  </div>
                  <p className="ai-summary">{bill.ai.summary}</p>
                </div>

                <div className="lines-box">
                  <table className="lines-table">
                    <thead>
                      <tr>
                        <th scope="col">{t("bills.lines.item")}</th>
                        <th scope="col" className="num">
                          {t("bills.lines.qty")}
                        </th>
                        <th scope="col" className="num">
                          {t("bills.lines.unitPrice")}
                        </th>
                        <th scope="col" className="num">
                          {t("bills.lines.amount")}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {bill.lines.map((l) => (
                        <tr key={l.id}>
                          <td>{l.description}</td>
                          <td className="num">{l.quantity}</td>
                          <td className="num">{formatRupees(l.unitPrice)}</td>
                          <td className="num">{formatRupees(l.quantity * l.unitPrice)}</td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      {bill.discount > 0 ? (
                        <>
                          <tr>
                            <th scope="row" colSpan={3}>
                              {t("bills.lines.subtotal")}
                            </th>
                            <td className="num">{formatRupees(subtotal)}</td>
                          </tr>
                          <tr>
                            <th scope="row" colSpan={3}>
                              {t("bills.lines.discount")}
                            </th>
                            <td className="num">-{formatRupees(bill.discount)}</td>
                          </tr>
                        </>
                      ) : null}
                      <tr className="total-row">
                        <th scope="row" colSpan={3}>
                          {t("bills.lines.total")}
                        </th>
                        <td className="num">{formatRupees(bill.total)}</td>
                      </tr>
                    </tfoot>
                  </table>
                </div>

                {bill.status === "rejected" && bill.rejectReason ? (
                  <p className="reject-reason">
                    {t("bills.rejectedReason", { reason: bill.rejectReason })}
                  </p>
                ) : null}

                {failed ? (
                  <div className="alert alert-error item-alert" role="alert">
                    <span>{t(errorKey(failed.code))}</span>
                    {failed.retryable ? (
                      <button
                        type="button"
                        className="btn btn-secondary"
                        disabled={busy}
                        onClick={() => void saves.retry(bill.id)}
                      >
                        {t("common.retry")}
                      </button>
                    ) : null}
                  </div>
                ) : null}

                {isPending ? (
                  <div className="card-actions">
                    {busy ? (
                      <span className="saving-indicator" role="status">
                        {t("common.saving")}
                      </span>
                    ) : null}
                    <div className="action-buttons">
                      <button
                        type="button"
                        className="btn btn-secondary"
                        disabled={busy}
                        onClick={() => setEditingBill(bill)}
                      >
                        {t("bills.actions.edit")}
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger-outline"
                        disabled={busy}
                        onClick={() => setRejectingBill(bill)}
                      >
                        {t("bills.actions.reject")}
                      </button>
                      <button
                        type="button"
                        className="btn btn-primary"
                        disabled={busy}
                        onClick={() => handleApprove(bill)}
                      >
                        {t("bills.actions.approve")}
                      </button>
                    </div>
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}

      {selectedBills.length > 0 ? (
        <div className="bulk-bar" role="region" aria-label={t("bills.selection.approveSelected")}>
          <div className="bulk-bar-inner">
            <div className="bulk-bar-info">
              <strong>
                {t("bills.selection.selectedCount", { count: selectedBills.length })}
              </strong>
              <span className="num">
                {t("bills.selection.selectedTotal", {
                  amount: formatRupees(selectedBills.reduce((s, b) => s + b.total, 0)),
                })}
              </span>
            </div>
            <div className="bulk-bar-actions">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setSelectedIds(new Set())}
              >
                {t("bills.selection.clear")}
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setBulkConfirmOpen(true)}
              >
                {t("bills.selection.approveSelected")}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      <EditBillDialog
        bill={editingBill}
        onClose={() => setEditingBill(null)}
        onSubmit={handleEdit}
      />

      <RejectBillDialog
        bill={rejectingBill}
        onClose={() => setRejectingBill(null)}
        onSubmit={handleReject}
      />

      <BulkApproveDialog
        bills={selectedBills}
        open={bulkConfirmOpen}
        onClose={() => setBulkConfirmOpen(false)}
        onConfirm={handleBulkApprove}
      />
    </div>
  );
}
