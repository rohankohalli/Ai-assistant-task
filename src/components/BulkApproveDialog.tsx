import { useTranslation } from "react-i18next";
import { formatRupees } from "../format";
import type { Bill } from "../mock-api";
import ModalDialog from "./ModalDialog";

interface BulkApproveDialogProps {
  bills: Bill[];
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

export default function BulkApproveDialog({
  bills,
  open,
  onClose,
  onConfirm,
}: BulkApproveDialogProps) {
  const { t } = useTranslation();
  const count = bills.length;
  const totalAmount = bills.reduce((sum, b) => sum + b.total, 0);
  const riskyCount = bills.filter((b) => b.ai.riskFlags.length > 0).length;

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      lightDismiss
      title={t("bills.bulkDialog.title", { count })}
    >
      <div className="dialog-form">
        <p>
          {t("bills.bulkDialog.summary", {
            count,
            amount: formatRupees(totalAmount),
          })}
        </p>

        {riskyCount > 0 ? (
          <p className="alert alert-warning" role="note">
            {t("bills.bulkDialog.riskWarning", { count: riskyCount })}
          </p>
        ) : null}

        <div className="dialog-actions">
          <button type="button" className="btn btn-secondary" onClick={onClose} autoFocus>
            {t("common.cancel")}
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              onConfirm();
              onClose();
            }}
          >
            {t("bills.bulkDialog.confirm", { count })}
          </button>
        </div>
      </div>
    </ModalDialog>
  );
}
