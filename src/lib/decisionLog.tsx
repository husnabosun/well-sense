import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';

export type Decision = 'Onaylandı' | 'Reddedildi';
export interface LogEntry { id: string; alertId: string; wellId: number; title: string; decision: Decision; at: string }
type DecisionMap = Record<string, Decision | undefined>;

interface Ctx {
  log: LogEntry[];
  decisions: DecisionMap;
  decide: (e: { alertId: string; wellId: number; title: string }, d: Decision) => void;
  undo: (alertId: string) => void;
}
const DecisionCtx = createContext<Ctx | null>(null);

const now = () => new Date().toLocaleString('tr-TR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });

export function DecisionProvider({ children }: { children: ReactNode }) {
  const [log, setLog] = useState<LogEntry[]>([]);
  const [decisions, setDecisions] = useState<DecisionMap>({});

  const decide = useCallback<Ctx['decide']>((e, d) => {
    setDecisions((m) => ({ ...m, [e.alertId]: d }));
    setLog((l) => [{ id: `${e.alertId}-${l.length}`, ...e, decision: d, at: now() }, ...l]);
  }, []);
  const undo = useCallback((alertId: string) => {
    setDecisions((m) => ({ ...m, [alertId]: undefined }));
    setLog((l) => l.filter((x) => x.alertId !== alertId));
  }, []);

  const value = useMemo(() => ({ log, decisions, decide, undo }), [log, decisions, decide, undo]);
  return <DecisionCtx.Provider value={value}>{children}</DecisionCtx.Provider>;
}

export function useDecisions() {
  const c = useContext(DecisionCtx);
  if (!c) throw new Error('useDecisions must be used inside DecisionProvider');
  return c;
}
