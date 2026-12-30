import { useEffect } from 'react';
import { X } from 'lucide-react';
import { LEGAL_DOCUMENTS, type LegalDocId } from '../data/legalDocuments';
import { Badge } from './ui';

interface LegalDocumentModalProps {
  docId: LegalDocId;
  onClose: () => void;
}

export function LegalDocumentModal({ docId, onClose }: LegalDocumentModalProps) {
  const doc = LEGAL_DOCUMENTS[docId];

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="legal-modal-title"
    >
      <div className="flex max-h-[85vh] w-full max-w-2xl flex-col rounded-[12px] border border-vf-border-strong bg-vf-surface shadow-xl">
        <header className="flex items-start justify-between gap-4 border-b border-vf-border px-6 py-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2
                id="legal-modal-title"
                className="font-display text-[17px] font-semibold tracking-[-0.015em] text-vf-text-primary"
              >
                {doc.title}
              </h2>
              <Badge tone="neutral">Offline Copy</Badge>
            </div>
            <p className="mt-0.5 text-[12.5px] text-vf-text-secondary">{doc.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close document"
            className="rounded-[6px] p-1 text-vf-text-muted transition hover:bg-vf-surface-hover hover:text-vf-text-primary"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5 select-text">
          {doc.draftNotice && (
            <div className="rounded-[8px] border border-vf-warning-border bg-vf-warning-soft px-3 py-2 text-[12px] text-vf-warning">
              {doc.draftNotice}
            </div>
          )}
          {doc.sections.map((section) => (
            <section key={section.heading} className="space-y-1.5">
              <h3 className="text-[13.5px] font-semibold text-vf-text-primary">
                {section.heading}
              </h3>
              <p className="text-[13px] leading-[1.6] text-vf-text-secondary">
                {section.body}
              </p>
            </section>
          ))}
        </div>

        <footer className="flex items-center justify-end border-t border-vf-border px-6 py-3">
          <button
            type="button"
            onClick={onClose}
            className="h-8 rounded-[6px] border border-vf-border-strong bg-vf-surface-elevated px-3 text-[12.5px] font-medium text-vf-text-primary hover:bg-vf-surface-hover"
          >
            Close
          </button>
        </footer>
      </div>
    </div>
  );
}
