import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { ArrowUpRight, ArrowRight } from 'lucide-react';

const tones = {
  red: 'bg-[#FDECEC] text-[#E5484D]', blue: 'bg-[#E8F0FE] text-[#2563EB]',
  orange: 'bg-[#FFF1DF] text-[#F59E0B]', green: 'bg-[#E7F6EC] text-[#16A34A]',
};

interface Props { icon: LucideIcon; tone: keyof typeof tones; value: string; unit?: string; label: ReactNode; delta: string; up?: boolean; flat?: boolean }

export default function KpiCard({ icon: Icon, tone, value, unit, label, delta, up, flat }: Props) {
  const Arrow = flat ? ArrowRight : ArrowUpRight;
  const color = flat ? 'text-muted' : up ? 'text-[#B45309]' : 'text-[#15803D]';
  return (
    <div className="card p-5">
      <div className="flex items-start justify-between">
        <div className={`flex h-12 w-12 items-center justify-center rounded-2xl ${tones[tone]}`}><Icon size={20} aria-hidden="true" /></div>
        <span className={`flex items-center gap-1 text-sm font-medium ${color}`}><Arrow size={14} aria-hidden="true" />{delta}</span>
      </div>
      <div className="mt-4 text-[28px] font-bold leading-none">{value}{unit && <span className="ml-1 text-xl">{unit}</span>}</div>
      <div className="mt-1.5 text-sm text-muted">{label}</div>
    </div>
  );
}
