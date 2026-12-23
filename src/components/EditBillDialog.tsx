import { useEffect, useId, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { formatRupees } from "../format";
import type { Bill, BillLine } from "../mock-api";
import ModalDialog from "./ModalDialog";

interface DraftLine {
  id: string;
  description: string;
  quantity: string;
  unitPrice: string;
}

interface EditBillDialogProps {
  bill: Bill | null;
  onClose: () => void;
  onSubmit: (billId: string, changes: { lines: BillLine[]; discount: number }) => void;
}

function parseWholeNumber(raw: string): number | null {
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const n = Number(trimmed);
  return Number.isSafeInteger(n) ? n : null;
}

export default function EditBillDialog({ bill, onClose, onSubmit }: EditBillDialogProps) {
  const { t } = useTranslation();
  const [lines, setLines] = useState<DraftLine[]>([]);
  const [discount, setDiscount] = useState("0");
  const [error, setError] = useState<string | null>(null);
  const discountId = useId();
  const errorId = useId();

  useEffect(() => {
    if (!bill) return;
    setLines(
      bill.lines.map((l) => ({
        id: l.id,
        description: l.description,
        quantity: String(l.quantity),
        unitPrice: String(l.unitPrice),
      })),
    );
    setDiscount(String(bill.discount));
    setError(null);
  }, [bill]);

  const subtotal = lines.reduce((sum, l) => {
    const q = parseWholeNumber(l.quantity) ?? 0;
    const p = parseWholeNumber(l.unitPrice) ?? 0;
    return sum + q * p;
  }, 0);
  const discountNum = parseWholeNumber(discount) ?? 0;
  const total = subtotal - discountNum;

  const updateLine = (index: number, patch: Partial<DraftLine>) => {
    setError(null);
    setLines((prev) => prev.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  };

  const addLine = () => {
    setError(null);
    setLines((prev) => [
      ...prev,
      {
        id: `L-new-${Date.now()}-${prev.length + 1}`,
        description: "",
        quantity: "1",
        unitPrice: "0",
      },
    ]);
  };

  const removeLine = (index: number) => {
    if (lines.length <= 1) return;
    setError(null);
    setLines((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!bill) return;

    if (lines.length === 0) {
      setError(t("bills.editDialog.validation.needLine"));
      return;
    }

    const parsedLines: BillLine[] = [];
    for (const l of lines) {
      if (!l.description.trim()) {
        setError(t("bills.editDialog.validation.emptyDescription"));
        return;
      }
      const q = parseWholeNumber(l.quantity);
      if (q === null || q < 1) {
        setError(t("bills.editDialog.validation.invalidQty"));
        return;
      }
      const p = parseWholeNumber(l.unitPrice);
      if (p === null || p < 0) {
        setError(t("bills.editDialog.validation.invalidPrice"));
        return;
      }
      parsedLines.push({
        id: l.id,
        description: l.description.trim(),
        quantity: q,
        unitPrice: p,
      });
    }

    const sub = parsedLines.reduce((s, l) => s + l.quantity * l.unitPrice, 0);
    const disc = parseWholeNumber(discount);
    if (disc === null || disc < 0 || disc > sub) {
      setError(t("bills.editDialog.validation.invalidDiscount", { max: formatRupees(sub) }));
      return;
    }

    onSubmit(bill.id, { lines: parsedLines, discount: disc });
    onClose();
  };

  return (
    <ModalDialog
      open={bill !== null}
      onClose={onClose}
      title={bill ? t("bills.editDialog.title", { id: bill.id }) : ""}
      subtitle={
        bill ? t("bills.editDialog.subtitle", { patient: bill.patient.name, doctor: bill.doctor }) : undefined
      }
    >
      <form onSubmit={handleSubmit} noValidate className="dialog-form">
        <p className="muted-note">{t("bills.editDialog.note")}</p>

        <div className="edit-lines">
          {lines.map((l, idx) => (
            <div key={l.id} className="edit-line-row">
              <div className="field field-grow">
                <label htmlFor={`line-desc-${l.id}`}>{t("bills.editDialog.description")}</label>
                <input
                  id={`line-desc-${l.id}`}
                  type="text"
                  value={l.description}
                  onChange={(e) => updateLine(idx, { description: e.target.value })}
                  autoFocus={idx === 0}
                  required
                />
              </div>

              <div className="field field-sm">
                <label htmlFor={`line-qty-${l.id}`}>{t("bills.editDialog.quantity")}</label>
                <input
                  id={`line-qty-${l.id}`}
                  type="text"
                  inputMode="numeric"
                  value={l.quantity}
                  onChange={(e) => updateLine(idx, { quantity: e.target.value })}
                  required
                />
              </div>

              <div className="field field-md">
                <label htmlFor={`line-price-${l.id}`}>{t("bills.editDialog.unitPrice")}</label>
                <input
                  id={`line-price-${l.id}`}
                  type="text"
                  inputMode="numeric"
                  value={l.unitPrice}
                  onChange={(e) => updateLine(idx, { unitPrice: e.target.value })}
                  required
                />
              </div>

              <div className="edit-line-remove">
                <button
                  type="button"
                  className="btn btn-ghost btn-danger-text"
                  onClick={() => removeLine(idx)}
                  disabled={lines.length <= 1}
                  aria-label={t("bills.editDialog.removeLine", { index: idx + 1 })}
                >
                  <span aria-hidden="true">✕</span>
                </button>
              </div>
            </div>
          ))}
        </div>

        <div>
          <button type="button" className="btn btn-secondary" onClick={addLine}>
            + {t("bills.editDialog.addLine")}
          </button>
        </div>

        <div className="edit-totals">
          <div className="field field-md">
            <label htmlFor={discountId}>{t("bills.editDialog.discount")}</label>
            <input
              id={discountId}
              type="text"
              inputMode="numeric"
              value={discount}
              onChange={(e) => {
                setError(null);
                setDiscount(e.target.value);
              }}
              aria-describedby={error ? errorId : undefined}
              aria-invalid={error ? "true" : undefined}
            />
          </div>

          <dl className="totals-summary">
            <div>
              <dt>{t("bills.editDialog.subtotal")}</dt>
              <dd className="num">{formatRupees(subtotal)}</dd>
            </div>
            <div className="totals-final">
              <dt>{t("bills.editDialog.newTotal")}</dt>
              <dd className="num">{formatRupees(total)}</dd>
            </div>
          </dl>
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
          <button type="submit" className="btn btn-primary">
            {t("common.save")}
          </button>
        </div>
      </form>
    </ModalDialog>
  );
}
