import { useEffect, useId, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { formatRupees } from "../format";
import type { Bill } from "../mock-api";
import ModalDialog from "./ModalDialog";

interface RejectBillDialogProps {
  bill: Bill | null;
  onClose: () => void;
  onSubmit: (billId: string, reason: string) => void;
}

const QUICK_REASON_KEYS = ["duplicate", "wrongFee", "notDone", "missingDiscount"] as const;

export default function RejectBillDialog({ bill, onClose, onSubmit }: RejectBillDialogProps) {
  const { t } = useTranslation();
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const textareaId = useId();
  const errorId = useId();

  useEffect(() => {
    if (!bill) return;
    setReason("");
    setError(null);
  }, [bill]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!bill) return;
    const trimmed = reason.trim();
    if (!trimmed) {
      setError(t("bills.rejectDialog.reasonRequired"));
      return;
    }
    onSubmit(bill.id, trimmed);
    onClose();
  };

  return (
    <ModalDialog
      open={bill !== null}
      onClose={onClose}
      title={bill ? t("bills.rejectDialog.title", { id: bill.id }) : ""}
      subtitle={
        bill
          ? t("bills.rejectDialog.subtitle", {
              patient: bill.patient.name,
              amount: formatRupees(bill.total),
            })
          : undefined
      }
    >
      <form onSubmit={handleSubmit} noValidate className="dialog-form">
        <div className="quick-reasons">
          <span className="quick-reasons-label">{t("bills.rejectDialog.quickReasons")}</span>
          <div className="quick-reasons-list">
            {QUICK_REASON_KEYS.map((key) => {
              const label = t(`bills.rejectDialog.quickList.${key}`);
              return (
                <button
                  key={key}
                  type="button"
                  className="btn btn-chip"
                  onClick={() => {
                    setError(null);
                    setReason(label);
                  }}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="field">
          <label htmlFor={textareaId}>
            {t("bills.rejectDialog.reasonLabel")} <span aria-hidden="true">*</span>
          </label>
          <textarea
            id={textareaId}
            rows={3}
            value={reason}
            placeholder={t("bills.rejectDialog.reasonPlaceholder")}
            onChange={(e) => {
              setError(null);
              setReason(e.target.value);
            }}
            aria-invalid={error ? "true" : undefined}
            aria-describedby={error ? errorId : undefined}
            autoFocus
            required
          />
        </div>

        {error ? (
          <p id={errorId} role="alert" className="form-error">
            {error}
          </p>
        ) : null}

        <div className="dialog-actions">
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            {t("common.cancel")}
          </button>
          <button type="submit" className="btn btn-danger">
            {t("bills.rejectDialog.submit")}
          </button>
        </div>
      </form>
    </ModalDialog>
  );
}
