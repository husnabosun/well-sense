import { Check, Eye, FlaskConical, GitMerge, PauseCircle, Wrench, type LucideIcon } from 'lucide-react';
import type { ActionKey } from './recommend';

export interface ActionMeta { key: ActionKey; label: string; icon: LucideIcon; chip: string; text: string; soft: string }

// One fixed icon + color per action, used everywhere in the app.
export const ACTIONS: Record<ActionKey, ActionMeta> = {
  devam: { key: 'devam', label: 'Çalışmaya devam', icon: Check, chip: 'bg-[#E7F6EC] text-[#15803D]', text: 'text-[#15803D]', soft: 'bg-[#E7F6EC]' },
  izle: { key: 'izle', label: 'İzle', icon: Eye, chip: 'bg-[#FFF1DF] text-[#9A5B00]', text: 'text-[#9A5B00]', soft: 'bg-[#FFF1DF]' },
  numune: { key: 'numune', label: 'Numune al', icon: FlaskConical, chip: 'bg-[#E8F0FE] text-[#1D4ED8]', text: 'text-[#1D4ED8]', soft: 'bg-[#E8F0FE]' },
  karistir: { key: 'karistir', label: 'Karıştır', icon: GitMerge, chip: 'bg-[#E8F0FE] text-[#1D4ED8]', text: 'text-[#1D4ED8]', soft: 'bg-[#E8F0FE]' },
  durdur: { key: 'durdur', label: 'Durdur ve başka kuyuya geç', icon: PauseCircle, chip: 'bg-[#FDECEC] text-[#C62828]', text: 'text-[#C62828]', soft: 'bg-[#FDECEC]' },
  sensor: { key: 'sensor', label: 'Sensörü kontrol et', icon: Wrench, chip: 'bg-gray-100 text-gray-600', text: 'text-gray-600', soft: 'bg-gray-100' },
};
