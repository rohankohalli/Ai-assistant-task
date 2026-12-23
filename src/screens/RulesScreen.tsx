import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import ModalDialog from "../components/ModalDialog";
import { formatDate, formatPercent } from "../format";
import { confirmRule, getLearnedRules, removeRule, type LearnedRule } from "../mock-api";
import { errorKey } from "../state/errors";
import { useLoad } from "../state/useLoad";
import { useSaves } from "../state/useSaves";

export default function RulesScreen() {
  const { t } = useTranslation();
  const { state, reload, update } = useLoad(getLearnedRules);
  const saves = useSaves();
  const [removingRule, setRemovingRule] = useState<LearnedRule | null>(null);

  const rules = state.status === "ready" ? state.data : [];

  const counts = useMemo(() => {
    let confirmed = 0;
    let suggested = 0;
    for (const r of rules) {
      if (r.status === "confirmed") confirmed += 1;
      else suggested += 1;
    }
    return { total: rules.length, confirmed, suggested };
  }, [rules]);

  const handleConfirm = (rule: LearnedRule) => {
    void saves.run(rule.id, async () => {
      const updated = await confirmRule(rule.id);
      update((list) => list.map((r) => (r.id === updated.id ? updated : r)));
      return updated;
    });
  };

  const handleRemove = (ruleId: string) => {
    void saves.run(ruleId, async () => {
      await removeRule(ruleId);
      update((list) => list.filter((r) => r.id !== ruleId));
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
        <p>{t("rules.loadError")}</p>
        <button type="button" className="btn btn-primary" onClick={reload}>
          {t("common.retry")}
        </button>
      </div>
    );
  }

  if (rules.length === 0) {
    return (
      <div className="state-box">
        <p>{t("rules.empty")}</p>
      </div>
    );
  }

  return (
    <div className="screen">
      <section className="summary-grid" aria-label={t("nav.rules")}>
        <div className="summary-card">
          <span className="summary-label">{t("rules.summary.total")}</span>
          <strong className="summary-value num">{counts.total}</strong>
        </div>
        <div className="summary-card">
          <span className="summary-label">{t("rules.summary.confirmed")}</span>
          <strong className="summary-value num">{counts.confirmed}</strong>
        </div>
        <div className={`summary-card ${counts.suggested > 0 ? "summary-card-warn" : ""}`}>
          <span className="summary-label">{t("rules.summary.suggested")}</span>
          <strong className="summary-value num">{counts.suggested}</strong>
        </div>
      </section>

      {saves.failedIds.length > 0 ? (
        <div className="alert alert-error banner-row" role="alert">
          <span>
            {t("rules.failedBanner", {
              count: saves.failedIds.length,
              ids: saves.failedIds.join(", "),
            })}
          </span>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => void saves.retryAll()}
          >
            {t("rules.retryFailed", { count: saves.failedIds.length })}
          </button>
        </div>
      ) : null}

      <ul className="card-list">
        {rules.map((rule) => {
          const busy = saves.isBusy(rule.id);
          const saveState = saves.states[rule.id];
          const failed = saveState?.status === "failed" ? saveState.error : null;

          return (
            <li
              key={rule.id}
              className={`rule-card ${rule.status === "suggested" ? "is-suggested" : "is-confirmed"}`}
            >
              <div className="rule-card-top">
                <div className="rule-badges">
                  <span className="bill-id">{rule.id}</span>
                  <span
                    className={`status-pill ${
                      rule.status === "confirmed" ? "status-approved" : "status-suggested"
                    }`}
                  >
                    {t(`rules.status.${rule.status}`)}
                  </span>
                  <span
                    className={`confidence-pill ${
                      rule.confidence < 0.6
                        ? "conf-low"
                        : rule.confidence < 0.85
                          ? "conf-med"
                          : "conf-high"
                    }`}
                  >
                    {t("rules.confidence", { percent: formatPercent(rule.confidence) })}
                  </span>
                </div>
                <span className="muted-meta">
                  {t("rules.timesApplied", { count: rule.timesApplied })}
                </span>
              </div>

              <h2 className="rule-text">{rule.text}</h2>

              <div className="rule-provenance">
                <p>
                  {t("rules.learnedFrom", {
                    count: rule.learnedFrom.correctionCount,
                    by: rule.learnedFrom.correctedBy,
                  })}
                </p>
                <p className="muted-meta">
                  {t("rules.dates", {
                    first: formatDate(rule.learnedFrom.firstSeen),
                    last: formatDate(rule.learnedFrom.lastSeen),
                  })}
                </p>
                {rule.learnedFrom.exampleBillIds.length > 0 ? (
                  <div className="example-bills">
                    <span>{t("rules.examples")}</span>
                    {rule.learnedFrom.exampleBillIds.map((id) => (
                      <code key={id} className="rule-chip">
                        {id}
                      </code>
                    ))}
                  </div>
                ) : null}
              </div>

              {failed ? (
                <div className="alert alert-error item-alert" role="alert">
                  <span>{t(errorKey(failed.code))}</span>
                  {failed.retryable ? (
                    <button
                      type="button"
                      className="btn btn-secondary"
                      disabled={busy}
                      onClick={() => void saves.retry(rule.id)}
                    >
                      {t("common.retry")}
                    </button>
                  ) : null}
                </div>
              ) : null}

              <div className="card-actions">
                {busy ? (
                  <span className="saving-indicator" role="status">
                    {t("common.saving")}
                  </span>
                ) : null}
                <div className="action-buttons">
                  <button
                    type="button"
                    className="btn btn-danger-outline"
                    disabled={busy}
                    onClick={() => setRemovingRule(rule)}
                  >
                    {t("common.remove")}
                  </button>
                  {rule.status === "suggested" ? (
                    <button
                      type="button"
                      className="btn btn-primary"
                      disabled={busy}
                      onClick={() => handleConfirm(rule)}
                    >
                      {t("rules.actions.confirm")}
                    </button>
                  ) : null}
                </div>
              </div>
            </li>
          );
        })}
      </ul>

      <ModalDialog
        open={removingRule !== null}
        onClose={() => setRemovingRule(null)}
        lightDismiss
        title={removingRule ? t("rules.removeDialog.title", { id: removingRule.id }) : ""}
      >
        <div className="dialog-form">
          {removingRule ? <p className="rule-quote">{removingRule.text}</p> : null}
          <p>{t("rules.removeDialog.body")}</p>
          <div className="dialog-actions">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setRemovingRule(null)}
              autoFocus
            >
              {t("common.cancel")}
            </button>
            <button
              type="button"
              className="btn btn-danger"
              onClick={() => {
                if (!removingRule) return;
                const id = removingRule.id;
                setRemovingRule(null);
                handleRemove(id);
              }}
            >
              {t("rules.removeDialog.confirm")}
            </button>
          </div>
        </div>
      </ModalDialog>
    </div>
  );
}
