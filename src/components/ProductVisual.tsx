import { useState } from 'react';
import {
  AirVent,
  Backpack,
  BatteryCharging,
  Camera,
  Coffee,
  Cpu,
  Footprints,
  Glasses,
  Headphones,
  Keyboard,
  LampDesk,
  Laptop,
  Monitor,
  Package,
  Shirt,
  ShoppingBag,
  Speaker,
  Wallet,
  Watch,
} from 'lucide-react';

interface ProductVisualProps {
  imageUrl?: string;
  visualVariant?: string;
  name: string;
  sku?: string;
  categoryName?: string;
  className?: string;
  priority?: boolean;
}

const VARIANT_PALETTES: Record<string, { lightBg: string; darkBg: string; accent: string }> = {
  headphones: { lightBg: 'from-[#E8ECEF] to-[#D8DFE6]', darkBg: 'dark:from-[#1B2230] dark:to-[#121824]', accent: '#1D4ED8' },
  laptop: { lightBg: 'from-[#ECEFF3] to-[#DCE2EA]', darkBg: 'dark:from-[#1C2331] dark:to-[#131926]', accent: '#334155' },
  keyboard: { lightBg: 'from-[#E7EBF0] to-[#D5DCE4]', darkBg: 'dark:from-[#1A202C] dark:to-[#111722]', accent: '#1D4ED8' },
  earbuds: { lightBg: 'from-[#EAEFF5] to-[#D6E0EC]', darkBg: 'dark:from-[#192334] dark:to-[#111827]', accent: '#2563EB' },
  speaker: { lightBg: 'from-[#EAECEF] to-[#D8DDE3]', darkBg: 'dark:from-[#1E242E] dark:to-[#141921]', accent: '#334155' },
  monitor: { lightBg: 'from-[#E8EDF2] to-[#D7E0EA]', darkBg: 'dark:from-[#182232] dark:to-[#111827]', accent: '#1D4ED8' },
  camera: { lightBg: 'from-[#E9ECEF] to-[#D5DBE1]', darkBg: 'dark:from-[#1B2028] dark:to-[#11151D]', accent: '#334155' },
  charger: { lightBg: 'from-[#EAECEF] to-[#DCE1E7]', darkBg: 'dark:from-[#1B222C] dark:to-[#121720]', accent: '#1D4ED8' },
  jacket: { lightBg: 'from-[#ECEEF1] to-[#DCE0E5]', darkBg: 'dark:from-[#1E222B] dark:to-[#14171F]', accent: '#334155' },
  sweater: { lightBg: 'from-[#EBECEF] to-[#D9DCE1]', darkBg: 'dark:from-[#1C2029] dark:to-[#13161E]', accent: '#475569' },
  shirt: { lightBg: 'from-[#EEF1F5] to-[#DCE3EB]', darkBg: 'dark:from-[#1B232F] dark:to-[#121823]', accent: '#1D4ED8' },
  trousers: { lightBg: 'from-[#ECEEEF] to-[#D9DFE3]', darkBg: 'dark:from-[#1C2127] dark:to-[#13171D]', accent: '#334155' },
  tee: { lightBg: 'from-[#F0F2F4] to-[#E0E4E8]', darkBg: 'dark:from-[#1D2228] dark:to-[#14181D]', accent: '#475569' },
  coat: { lightBg: 'from-[#E9ECEF] to-[#D4DAE0]', darkBg: 'dark:from-[#1A2029] dark:to-[#12161E]', accent: '#1E293B' },
  sneaker: { lightBg: 'from-[#ECEEF0] to-[#DAE0E6]', darkBg: 'dark:from-[#1D222A] dark:to-[#141820]', accent: '#1D4ED8' },
  watch: { lightBg: 'from-[#E8ECF0] to-[#D6DDE5]', darkBg: 'dark:from-[#1A212B] dark:to-[#11161E]', accent: '#1E293B' },
  backpack: { lightBg: 'from-[#EAECEF] to-[#D7DCE2]', darkBg: 'dark:from-[#1B2028] dark:to-[#12161D]', accent: '#334155' },
  wallet: { lightBg: 'from-[#ECECEF] to-[#D8D8DE]', darkBg: 'dark:from-[#1D1F27] dark:to-[#14161D]', accent: '#475569' },
  sunglasses: { lightBg: 'from-[#E9EDF1] to-[#D8DFE7]', darkBg: 'dark:from-[#1A212B] dark:to-[#121720]', accent: '#1D4ED8' },
  belt: { lightBg: 'from-[#ECEDEF] to-[#D9DCE0]', darkBg: 'dark:from-[#1C1F25] dark:to-[#13161B]', accent: '#334155' },
  sleeve: { lightBg: 'from-[#EAECEF] to-[#D8DCE0]', darkBg: 'dark:from-[#1B2026] dark:to-[#13161C]', accent: '#475569' },
  flask: { lightBg: 'from-[#E8EEF2] to-[#D4DFE8]', darkBg: 'dark:from-[#18222B] dark:to-[#111820]', accent: '#1D4ED8' },
  duffle: { lightBg: 'from-[#EAECEE] to-[#D6DCE0]', darkBg: 'dark:from-[#1B2026] dark:to-[#13171C]', accent: '#334155' },
  espresso: { lightBg: 'from-[#ECEEF0] to-[#DADEE3]', darkBg: 'dark:from-[#1D2128] dark:to-[#14171D]', accent: '#334155' },
  purifier: { lightBg: 'from-[#EDF1F4] to-[#DCE4EC]', darkBg: 'dark:from-[#1A232D] dark:to-[#121822]', accent: '#1D4ED8' },
  kettle: { lightBg: 'from-[#ECEFF1] to-[#D9E0E4]', darkBg: 'dark:from-[#1B2229] dark:to-[#13181E]', accent: '#334155' },
  lamp: { lightBg: 'from-[#EFEFEF] to-[#DFE1E5]', darkBg: 'dark:from-[#1E2025] dark:to-[#14161B]', accent: '#1D4ED8' },
  blender: { lightBg: 'from-[#EBEEF1] to-[#D7DEE5]', darkBg: 'dark:from-[#1B222A] dark:to-[#121720]', accent: '#334155' },
  vacuum: { lightBg: 'from-[#EAECEF] to-[#D7DCE2]', darkBg: 'dark:from-[#1B2028] dark:to-[#13171F]', accent: '#1D4ED8' },
  humidifier: { lightBg: 'from-[#EDF0F3] to-[#DBE2E9]', darkBg: 'dark:from-[#1A2129] dark:to-[#121820]', accent: '#2563EB' },
  grinder: { lightBg: 'from-[#EBEDEF] to-[#D8DCE0]', darkBg: 'dark:from-[#1C2026] dark:to-[#14171D]', accent: '#334155' },
};

function renderVariantIcon(variant: string) {
  const cls = 'w-14 h-14 text-[#1E293B] dark:text-[#CBD5E1] stroke-[1.25] transition-transform duration-300 group-hover:scale-105';
  switch (variant) {
    case 'headphones': return <Headphones className={cls} />;
    case 'laptop': return <Laptop className={cls} />;
    case 'keyboard': return <Keyboard className={cls} />;
    case 'earbuds': return <Headphones className={cls} />;
    case 'speaker': return <Speaker className={cls} />;
    case 'monitor': return <Monitor className={cls} />;
    case 'camera': return <Camera className={cls} />;
    case 'charger': return <BatteryCharging className={cls} />;
    case 'jacket':
    case 'sweater':
    case 'shirt':
    case 'tee':
    case 'coat': return <Shirt className={cls} />;
    case 'trousers': return <ShoppingBag className={cls} />;
    case 'sneaker': return <Footprints className={cls} />;
    case 'watch': return <Watch className={cls} />;
    case 'backpack':
    case 'duffle': return <Backpack className={cls} />;
    case 'wallet': return <Wallet className={cls} />;
    case 'sunglasses': return <Glasses className={cls} />;
    case 'sleeve': return <Laptop className={cls} />;
    case 'espresso':
    case 'kettle':
    case 'grinder': return <Coffee className={cls} />;
    case 'purifier':
    case 'humidifier': return <AirVent className={cls} />;
    case 'lamp': return <LampDesk className={cls} />;
    case 'blender':
    case 'vacuum': return <Cpu className={cls} />;
    default: return <Package className={cls} />;
  }
}

export function ProductVisual({
  imageUrl,
  visualVariant = 'generic',
  name,
  sku,
  categoryName,
  className = 'w-full h-full',
  priority = false,
}: ProductVisualProps) {
  const [failed, setFailed] = useState(false);

  if (imageUrl && !failed) {
    return (
      <div className={`relative overflow-hidden bg-[#ECEFF3] dark:bg-[#141A24] ${className}`}>
        <img
          src={imageUrl}
          alt={name}
          loading={priority ? 'eager' : 'lazy'}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
      </div>
    );
  }

  const palette = VARIANT_PALETTES[visualVariant] || VARIANT_PALETTES['headphones'];
  return (
    <div
      className={`relative overflow-hidden bg-gradient-to-br ${palette.lightBg} ${palette.darkBg} flex flex-col items-center justify-center p-6 select-none ${className}`}
      role="img"
      aria-label={name}
    >
      {/* Subtle architectural plinth horizon */}
      <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/[0.04] to-transparent dark:from-white/[0.03]" />
      <div className="absolute inset-4 border border-black/[0.05] dark:border-white/[0.06] pointer-events-none" />

      <div className="relative z-10 flex flex-col items-center justify-center gap-3">
        <div className="w-24 h-24 rounded-full bg-white/70 dark:bg-white/[0.05] border border-black/[0.06] dark:border-white/[0.08] flex items-center justify-center shadow-sm">
          {renderVariantIcon(visualVariant)}
        </div>
        {sku && (
          <span className="font-mono text-[11px] tracking-wider text-[#475569] dark:text-[#94A3B8] tabular-nums">
            {sku}
          </span>
        )}
      </div>

      {categoryName && (
        <span className="absolute bottom-6 left-6 text-[11px] text-[#64748B] dark:text-[#94A3B8]">
          {categoryName}
        </span>
      )}
    </div>
  );
}
