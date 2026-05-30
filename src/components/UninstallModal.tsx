interface UninstallModalProps {
  gameName: string;
  installPath: string;
  uninstalling: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export default function UninstallModal({
  gameName,
  installPath,
  uninstalling,
  onCancel,
  onConfirm,
}: UninstallModalProps) {
  return (
    <div className="modal-overlay" onClick={uninstalling ? undefined : onCancel}>
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="uninstall-modal-title"
        onClick={(event) => event.stopPropagation()}
      >
        <h2 id="uninstall-modal-title" className="modal-title">
          Uninstall {gameName}?
        </h2>

        <p className="modal-body">
          This removes the game from your computer entirely, not just from Game Library.
          The install folder will be moved to the Recycle Bin.
        </p>

        <p className="modal-path" title={installPath}>
          {installPath}
        </p>

        <div className="modal-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onCancel}
            disabled={uninstalling}
          >
            Cancel
          </button>
          <button
            type="button"
            className="btn btn-danger-solid"
            onClick={onConfirm}
            disabled={uninstalling}
          >
            {uninstalling ? "Uninstalling..." : "Uninstall"}
          </button>
        </div>
      </div>
    </div>
  );
}
