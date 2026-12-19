import React from 'react';
import { MessageSquare } from 'lucide-react';
import { DialogueNode } from '../game/types';

interface DialogueOverlayProps {
  node: DialogueNode;
  onChoose: (nextNodeId?: string) => void;
  onClose: () => void;
}

export const DialogueOverlay: React.FC<DialogueOverlayProps> = ({ node, onChoose, onClose }) => {
  return (
    <div className="fixed inset-x-0 bottom-0 z-40 p-4 sm:p-6 flex justify-center pointer-events-auto">
      <div className="w-full max-w-2xl bg-zinc-950/95 border border-zinc-700 rounded-lg p-5 shadow-2xl">
        <div className="flex items-center gap-2.5 text-xs text-zinc-400 mb-2">
          <MessageSquare className="w-4 h-4 text-red-500" />
          <span className="font-semibold text-zinc-100 text-sm">{node.speaker}</span>
          <span aria-hidden="true">·</span>
          <span>{node.role}</span>
        </div>

        <p className="text-sm sm:text-base text-zinc-200 leading-relaxed">{node.text}</p>

        <div className="mt-4 flex flex-col gap-2">
          {node.choices && node.choices.length > 0 ? (
            node.choices.map((c, idx) => (
              <button
                key={idx}
                onClick={() => onChoose(c.nextNodeId)}
                className="w-full text-left px-4 py-2.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 hover:border-red-500/70 rounded text-sm text-zinc-100 transition-colors cursor-pointer"
              >
                {c.label}
              </button>
            ))
          ) : (
            <div className="flex justify-end">
              <button
                onClick={onClose}
                className="px-5 py-2 bg-red-600 hover:bg-red-500 text-white text-sm font-semibold rounded cursor-pointer"
              >
                Continue [E]
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
