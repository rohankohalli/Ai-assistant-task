import { useEffect, useId, useRef, type ReactNode } from "react";
import { useTranslation } from "react-i18next";

interface ModalDialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  lightDismiss?: boolean;
  children: ReactNode;
}

export default function ModalDialog({
  open,
  onClose,
  title,
  subtitle,
  lightDismiss = false,
  children,
}: ModalDialogProps) {
  const { t } = useTranslation();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const pressedOutside = useRef(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      dialog.returnValue = "";
      onClose();
    };

    dialog.addEventListener("close", handleClose);
    return () => dialog.removeEventListener("close", handleClose);
  }, [onClose]);

  const isOutside = (e: React.PointerEvent<HTMLDialogElement>, dialog: HTMLDialogElement) => {
    const r = dialog.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };

  return (
    <dialog
      ref={dialogRef}
      className="modal-dialog"
      aria-labelledby={titleId}
      {...(lightDismiss ? ({ closedby: "any" } as Record<string, string>) : {})}
      onPointerDown={(e) => {
        if (!lightDismiss || !dialogRef.current) return;
        pressedOutside.current = isOutside(e, dialogRef.current);
      }}
      onPointerUp={(e) => {
        if (!lightDismiss || !dialogRef.current) return;
        if (pressedOutside.current && isOutside(e, dialogRef.current)) {
          dialogRef.current.close();
        }
        pressedOutside.current = false;
      }}
    >
      <div className="modal-header">
        <div>
          <h1 id={titleId} className="modal-title">
            {title}
          </h1>
          {subtitle ? <p className="modal-subtitle">{subtitle}</p> : null}
        </div>
        <button
          type="button"
          className="btn btn-ghost btn-icon"
          onClick={() => dialogRef.current?.close()}
          aria-label={t("common.close")}
        >
          <span aria-hidden="true">✕</span>
        </button>
      </div>
      <div className="modal-body">{children}</div>
    </dialog>
  );
}
