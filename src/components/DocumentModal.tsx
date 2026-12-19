import React from 'react';
import { FileText, X } from 'lucide-react';
import { InspectDocument } from '../game/types';

interface DocumentModalProps {
  doc: InspectDocument;
  onClose: () => void;
}

export const DocumentModal: React.FC<DocumentModalProps> = ({ doc, onClose }) => {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4">
      <div className="w-full max-w-lg bg-stone-100 text-stone-900 rounded-md shadow-2xl border border-stone-300 overflow-hidden">
        <div className="flex items-start justify-between gap-4 px-6 py-4 bg-stone-200 border-b border-stone-300">
          <div className="flex items-start gap-3">
            <FileText className="w-5 h-5 text-stone-700 mt-0.5 shrink-0" />
            <div>
              <h2 className="font-display text-2xl font-bold tracking-tight text-stone-900">
                {doc.title}
              </h2>
              <p className="text-xs text-stone-600">{doc.subtitle}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-stone-600 hover:text-stone-950 rounded cursor-pointer"
            aria-label="Close Document"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-6 space-y-3 text-sm leading-relaxed text-stone-800">
          {doc.body.map((p, i) => (
            <p key={i}>{p}</p>
          ))}
        </div>
        <div className="px-6 py-3 bg-stone-200/70 border-t border-stone-300 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-1.5 bg-stone-900 hover:bg-stone-800 text-stone-100 text-xs font-semibold rounded cursor-pointer"
          >
            Put Away [E]
          </button>
        </div>
      </div>
    </div>
  );
};
