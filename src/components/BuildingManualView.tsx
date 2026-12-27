import { Flame, Hammer, Home, Layers, Wheat, Wrench } from 'lucide-react';
import { useState } from 'react';
import { canAffordCosts, countItemInSlots } from '../game/inventory';
import {
  BLUEPRINTS,
  BlueprintCategory,
  HudSnapshot,
  ITEM_DEFS,
  StructureType,
} from '../game/types';
import { ItemIcon } from './ItemIcon';

interface BuildingManualViewProps {
  snapshot: HudSnapshot;
  onBuildBlueprint: (type: StructureType) => void;
}

const CATEGORIES: { id: BlueprintCategory; label: string; Icon: typeof Flame }[] = [
  { id: 'survival', label: 'Survival', Icon: Flame },
  { id: 'buildings', label: 'Buildings', Icon: Home },
  { id: 'modular', label: 'Modular', Icon: Layers },
  { id: 'farming', label: 'Farming', Icon: Wheat },
  { id: 'other', label: 'Other', Icon: Wrench },
];

export function BuildingManualView({ snapshot, onBuildBlueprint }: BuildingManualViewProps) {
  const [category, setCategory] = useState<BlueprintCategory>('survival');
  const { slots } = snapshot;

  const filtered = BLUEPRINTS.filter((b) => b.category === category);

  return (
    <div className="flex flex-col gap-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2.5 pb-2.5 border-b border-[#6bc453]/20">
        <div className="inline-flex items-center gap-1 p-1 rounded-[6px] bg-[#0b120c] border border-[#6bc453]/22">
          {CATEGORIES.map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setCategory(id)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[4px] text-xs font-bold uppercase tracking-[0.06em] cursor-pointer transition-colors ${
                category === id
                  ? 'bg-[#316826] border border-[#7ed962] text-[#f4f7f2]'
                  : 'text-[#b8c4b5] hover:text-[#f4f7f2]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3 text-xs text-[#b8c4b5]">
          {(['logs', 'sticks', 'stone', 'fiber', 'rope'] as const).map((id) => (
            <span key={id} className="inline-flex items-center gap-1">
              <ItemIcon itemId={id} className="w-4 h-4" />
              <span className="font-mono-num text-[#f4f7f2] font-semibold">{countItemInSlots(slots, id)}</span>
            </span>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {filtered.map((bp) => {
          const affordable = canAffordCosts(slots, bp.costs);
          return (
            <div
              key={bp.id}
              className="rounded-[7px] border border-[#6bc453]/24 bg-[#111a12] p-4 flex flex-col justify-between gap-3"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-sm font-bold text-[#f4f7f2]">{bp.name}</h3>
                  <span
                    className={`text-[10px] font-bold uppercase tracking-[0.06em] whitespace-nowrap ${
                      affordable ? 'text-[#7ed962]' : 'text-[#f09d97]'
                    }`}
                  >
                    {affordable ? 'Ready' : 'Missing'}
                  </span>
                </div>
                <p className="text-xs text-[#b8c4b5] mt-1 leading-relaxed">{bp.description}</p>

                <div className="mt-3 flex flex-wrap items-center gap-1.5">
                  {bp.costs.map((c) => {
                    const owned = countItemInSlots(slots, c.itemId);
                    const met = owned >= c.qty;
                    return (
                      <div
                        key={c.itemId}
                        className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-[5px] border text-[11px] ${
                          met
                            ? 'border-[#6bc453]/45 bg-[#162916] text-[#c6f0b9]'
                            : 'border-[#d95f56]/38 bg-[#241414] text-[#f5b4b0]'
                        }`}
                      >
                        <ItemIcon itemId={c.itemId} className="w-4 h-4" />
                        <span>{ITEM_DEFS[c.itemId].shortName}</span>
                        <span className="font-mono-num font-bold">
                          {owned}/{c.qty}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <button
                type="button"
                disabled={!affordable}
                onClick={() => onBuildBlueprint(bp.id)}
                className={`w-full inline-flex items-center justify-center gap-1.5 h-9 rounded-[5px] text-xs font-bold uppercase tracking-[0.08em] transition-colors ${
                  affordable
                    ? 'border border-[#7ed962] bg-[#316826] text-[#f4f7f2] hover:bg-[#3d822f] cursor-pointer'
                    : 'border border-[#f4f7f2]/10 bg-[#151e16] text-[#f4f7f2]/32 cursor-not-allowed'
                }`}
              >
                <Hammer className="w-3.5 h-3.5" />
                Place Blueprint
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
