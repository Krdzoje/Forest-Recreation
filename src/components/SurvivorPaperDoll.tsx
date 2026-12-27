import { ARMOR_DEFS, EquippedArmorState, EquippedTool, ITEM_DEFS } from '../game/types';

interface SurvivorPaperDollProps {
  armorSlots: EquippedArmorState;
  equippedTool: EquippedTool;
}

/**
 * Full-skin Minecraft-style survivor paper-doll preview that dynamically renders
 * the player's equipped Helmet, Chestplate, Leggings, and Boots in real time.
 */
export function SurvivorPaperDoll({ armorSlots, equippedTool }: SurvivorPaperDollProps) {
  const headDef = armorSlots.head ? ARMOR_DEFS[armorSlots.head.itemId] : undefined;
  const chestDef = armorSlots.chest ? ARMOR_DEFS[armorSlots.chest.itemId] : undefined;
  const legsDef = armorSlots.legs ? ARMOR_DEFS[armorSlots.legs.itemId] : undefined;
  const feetDef = armorSlots.feet ? ARMOR_DEFS[armorSlots.feet.itemId] : undefined;

  const toolColor = equippedTool ? ITEM_DEFS[equippedTool]?.accent ?? '#d4a644' : null;

  return (
    <div className="relative w-full h-[228px] rounded-[7px] border border-[#6bc453]/26 bg-[radial-gradient(circle_at_50%_40%,#1d2e20_0%,#0b120c_78%)] flex items-center justify-center overflow-hidden">
      {/* Subtle ground ring */}
      <div className="absolute bottom-5 w-28 h-5 rounded-full bg-[#6bc453]/12 border border-[#6bc453]/25" />

      <svg
        viewBox="0 0 140 210"
        className="w-[132px] h-[198px] drop-shadow-[0_10px_18px_rgba(0,0,0,0.65)]"
        aria-label="Survivor character preview"
      >
        {/* Neck */}
        <rect x="61" y="54" width="18" height="10" rx="2" fill="#d9b293" />

        {/* Base Head & Hair */}
        <rect x="49" y="16" width="42" height="40" rx="6" fill="#e2bc9c" stroke="#8a654a" strokeWidth="1.5" />
        {/* Hair cap */}
        <path d="M48 31 C48 16, 92 16, 92 31 L90 26 C84 22, 56 22, 50 26 Z" fill="#3a291f" />
        <rect x="48" y="17" width="44" height="12" rx="4" fill="#3a291f" />
        {/* Eyes & brow */}
        <rect x="57" y="34" width="7" height="5" rx="1.5" fill="#1e2426" />
        <rect x="76" y="34" width="7" height="5" rx="1.5" fill="#1e2426" />
        <rect x="58" y="35" width="2.2" height="2" fill="#ffffff" />
        <rect x="77" y="35" width="2.2" height="2" fill="#ffffff" />
        <path d="M63 46 Q70 49 77 46" stroke="#8c5a44" strokeWidth="2" fill="none" strokeLinecap="round" />

        {/* Equipped HELMET overlay */}
        {headDef && (
          <g>
            <path
              d="M46 34 L46 21 C46 12, 94 12, 94 21 L94 34 L86 34 L86 24 L54 24 L54 34 Z"
              fill={headDef.colorHex}
              stroke={headDef.trimHex}
              strokeWidth="2"
            />
            <rect x="47" y="21" width="46" height="5" fill={headDef.trimHex} opacity="0.7" />
            <rect x="67" y="14" width="6" height="14" rx="1" fill={headDef.trimHex} opacity="0.8" />
          </g>
        )}

        {/* Base Arms */}
        <rect x="24" y="63" width="20" height="58" rx="5" fill="#3d523d" stroke="#223022" strokeWidth="1.5" />
        <rect x="96" y="63" width="20" height="58" rx="5" fill="#3d523d" stroke="#223022" strokeWidth="1.5" />
        {/* Hands */}
        <rect x="26" y="113" width="16" height="14" rx="4" fill="#d9b293" stroke="#8a654a" strokeWidth="1.2" />
        <rect x="98" y="113" width="16" height="14" rx="4" fill="#d9b293" stroke="#8a654a" strokeWidth="1.2" />

        {/* Held Tool indicator in Right Hand */}
        {toolColor && (
          <g transform="translate(106, 118) rotate(-28)">
            <rect x="-2.5" y="-34" width="5" height="38" rx="2" fill="#6b4d31" />
            <rect x="-9" y="-42" width="18" height="11" rx="2.5" fill={toolColor} stroke="#1a1a1a" strokeWidth="1.2" />
          </g>
        )}

        {/* Base Torso (Survivor olive jacket) */}
        <rect x="45" y="62" width="50" height="58" rx="5" fill="#465e44" stroke="#263625" strokeWidth="1.5" />
        <rect x="66" y="62" width="8" height="58" fill="#2f402e" />
        {/* Utility Belt */}
        <rect x="45" y="110" width="50" height="9" fill="#593e28" />
        <rect x="65" y="111" width="10" height="7" rx="1" fill="#c9a84c" />

        {/* Equipped CHESTPLATE overlay */}
        {chestDef && (
          <g>
            <rect
              x="43"
              y="60"
              width="54"
              height="55"
              rx="6"
              fill={chestDef.colorHex}
              stroke={chestDef.trimHex}
              strokeWidth="2.2"
            />
            {/* Pauldrons */}
            <rect x="22" y="60" width="24" height="22" rx="5" fill={chestDef.colorHex} stroke={chestDef.trimHex} strokeWidth="2" />
            <rect x="94" y="60" width="24" height="22" rx="5" fill={chestDef.colorHex} stroke={chestDef.trimHex} strokeWidth="2" />
            {/* Center chest emblem */}
            <path d="M58 72 L70 84 L82 72" stroke={chestDef.trimHex} strokeWidth="2.5" fill="none" />
            <rect x="43" y="106" width="54" height="8" fill={chestDef.trimHex} />
          </g>
        )}

        {/* Base Legs (Dark survival cargo pants) */}
        <rect x="47" y="121" width="21" height="58" rx="3" fill="#32383e" stroke="#1b1f24" strokeWidth="1.5" />
        <rect x="72" y="121" width="21" height="58" rx="3" fill="#32383e" stroke="#1b1f24" strokeWidth="1.5" />

        {/* Equipped LEGGINGS overlay */}
        {legsDef && (
          <g>
            <rect x="45" y="118" width="50" height="14" rx="2" fill={legsDef.trimHex} />
            <rect
              x="45"
              y="128"
              width="23"
              height="44"
              rx="3"
              fill={legsDef.colorHex}
              stroke={legsDef.trimHex}
              strokeWidth="2"
            />
            <rect
              x="72"
              y="128"
              width="23"
              height="44"
              rx="3"
              fill={legsDef.colorHex}
              stroke={legsDef.trimHex}
              strokeWidth="2"
            />
          </g>
        )}

        {/* Base Boots */}
        <rect x="45" y="172" width="24" height="22" rx="4" fill="#3d2c20" stroke="#1f150e" strokeWidth="1.5" />
        <rect x="71" y="172" width="24" height="22" rx="4" fill="#3d2c20" stroke="#1f150e" strokeWidth="1.5" />

        {/* Equipped BOOTS overlay */}
        {feetDef && (
          <g>
            <rect
              x="43"
              y="168"
              width="26"
              height="26"
              rx="5"
              fill={feetDef.colorHex}
              stroke={feetDef.trimHex}
              strokeWidth="2"
            />
            <rect
              x="71"
              y="168"
              width="26"
              height="26"
              rx="5"
              fill={feetDef.colorHex}
              stroke={feetDef.trimHex}
              strokeWidth="2"
            />
            <rect x="43" y="186" width="26" height="8" rx="2" fill={feetDef.trimHex} />
            <rect x="71" y="186" width="26" height="8" rx="2" fill={feetDef.trimHex} />
          </g>
        )}
      </svg>
    </div>
  );
}
