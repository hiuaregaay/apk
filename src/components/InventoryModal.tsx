import React from 'react';
import { Backpack, BatteryCharging, Disc, Flashlight, HeartPulse, KeyRound, X } from 'lucide-react';
import { InventoryItem } from '../game/types';

interface InventoryModalProps {
  items: InventoryItem[];
  flashlightUnlocked: boolean;
  battery: number;
  collectedTapes: number;
  onUseItem: (id: string) => void;
  onClose: () => void;
}

export const InventoryModal: React.FC<InventoryModalProps> = ({
  items,
  flashlightUnlocked,
  battery,
  collectedTapes,
  onUseItem,
  onClose,
}) => {
  const renderIcon = (icon: string) => {
    switch (icon) {
      case 'key':
      case 'keycard':
        return <KeyRound className="w-5 h-5 text-amber-400 shrink-0" />;
      case 'battery':
        return <BatteryCharging className="w-5 h-5 text-sky-400 shrink-0" />;
      case 'medkit':
        return <HeartPulse className="w-5 h-5 text-red-400 shrink-0" />;
      case 'tape':
        return <Disc className="w-5 h-5 text-cyan-400 shrink-0" />;
      default:
        return <Flashlight className="w-5 h-5 text-zinc-300 shrink-0" />;
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4">
      <div className="w-full max-w-xl max-h-[85vh] flex flex-col bg-zinc-950 border border-zinc-800 rounded-lg shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-800">
          <div className="flex items-center gap-3">
            <Backpack className="w-5 h-5 text-red-500" />
            <div>
              <h2 className="font-display text-2xl font-bold uppercase tracking-wide text-zinc-100">
                Backpack & Evidence
              </h2>
              <p className="text-xs text-zinc-400">
                Incident Tapes Collected: {collectedTapes}/4 · Keys unlock wing doors automatically
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-zinc-400 hover:text-zinc-100 border border-zinc-800 rounded-md cursor-pointer"
            aria-label="Close Inventory"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-2.5">
          {flashlightUnlocked && (
            <div className="flex items-center justify-between gap-4 px-4 py-3 bg-zinc-900/70 border border-zinc-800 rounded-md">
              <div className="flex items-center gap-3">
                <Flashlight className="w-5 h-5 text-amber-400 shrink-0" />
                <div>
                  <div className="text-sm font-semibold text-zinc-100">Security Flashlight</div>
                  <div className="text-xs text-zinc-400">
                    Press [F] to toggle · Battery {battery}%
                  </div>
                </div>
              </div>
              <span className="text-xs font-mono text-zinc-400">Equipped</span>
            </div>
          )}

          {items.length === 0 && !flashlightUnlocked && (
            <div className="py-12 text-center text-sm text-zinc-400">
              Your backpack is currently empty. Search desks, counters, and offices.
            </div>
          )}

          {items.map((item, idx) => (
            <div
              key={`${item.id}-${idx}`}
              className="flex items-center justify-between gap-4 px-4 py-3 bg-zinc-900/50 border border-zinc-800 rounded-md"
            >
              <div className="flex items-start gap-3 min-w-0">
                <div className="mt-0.5">{renderIcon(item.icon)}</div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-zinc-100">{item.name}</span>
                    {item.quantity > 1 && (
                      <span className="text-xs font-mono tabular-nums text-zinc-400">
                        x{item.quantity}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-zinc-400 mt-0.5">{item.description}</p>
                </div>
              </div>

              {item.category === 'consumable' && (
                <button
                  onClick={() => onUseItem(item.id)}
                  className="px-3.5 py-1.5 bg-red-600 hover:bg-red-500 text-white text-xs font-semibold rounded shrink-0 cursor-pointer"
                >
                  Use
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
