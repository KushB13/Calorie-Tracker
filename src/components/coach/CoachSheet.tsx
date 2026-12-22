import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, ArrowUp, ChevronDown } from 'lucide-react';
import { CoachMark } from '@/components/coach/CoachMark';
import { CoachTelemetryCard } from '@/components/coach/CoachTelemetryCard';
import { DayStrata } from '@/components/coach/DayStrata';
import { useCoachConversation } from '@/components/coach/useCoachConversation';
import { useAnimatedNumber } from '@/components/ui/useAnimatedNumber';
import { useExitPresence } from '@/components/ui/useExitPresence';
import { useModalFocusTrap } from '@/components/ui/useModalFocusTrap';
import { BUDDY_DESTINATIONS, type BuddyDestination } from '@/lib/buddyEngine';
import { buildStrataLayers } from '@/lib/strataEngine';
import { isChatGeminiConfigured } from '@/services/aiService';
import { useAppStore } from '@/store/useAppStore';
import { useCoachStore, type CoachMessage } from '@/store/useCoachStore';
import { prefersReducedMotion } from '@/utils/a11y';
import { toLocalDateKey } from '@/utils/date';

export interface CoachSheetProps {
  onNavigate: (dest: BuddyDestination) => void;
}

/** Slides Coach up over whatever tab is open, and away again (docs/design.md §10). */
export const CoachSheet: React.FC<CoachSheetProps> = ({ onNavigate }) => {
  const open = useCoachStore((s) => s.open);
  const present = useExitPresence(open);
  const ready = useAppStore((s) => Boolean(s.userDoc));
  if (!present || !ready) return null;
  return <CoachPanel open={open} onNavigate={onNavigate} />;
};

/** Height the on-screen keyboard covers, so the message box can stay above it. */
function useKeyboardInset(): number {
  const [inset, setInset] = useState(0);
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const update = () => {
      const covered = Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop));
      setInset(covered > 80 ? covered : 0);
    };
    update();
    vv.addEventListener('resize', update);
    vv.addEventListener('scroll', update);
    return () => {
      vv.removeEventListener('resize', update);
      vv.removeEventListener('scroll', update);
    };
  }, []);
  return inset;
}

function getPrompts(unitSystem: 'metric' | 'imperial' | undefined): string[] {
  return [
    'What should I eat next?',
    "How's my day looking?",
    unitSystem === 'imperial' ? 'Log 16 oz water' : 'Log 500 ml water',
    'How are my micros?',
  ];
}

export const CoachPanel: React.FC<{
  open: boolean;
  onNavigate: (dest: BuddyDestination) => void;
}> = ({ open, onNavigate }) => {
  const closeCoach = useCoachStore((s) => s.closeCoach);
  const { messages, thinking, liveSnapshot, send, undo, userDoc, selectedDate, dailyLogs } =
    useCoachConversation();
  const [input, setInput] = useState('');
  const panelRef = useRef<HTMLDivElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);
  const keyboardInset = useKeyboardInset();

  useModalFocusTrap({ open, containerRef: panelRef, onEscape: closeCoach, lockScroll: true });

  useEffect(() => {
    if (!open) return;
    useAppStore.getState().registerOpenModal();
    return () => useAppStore.getState().unregisterOpenModal();
  }, [open]);

  useEffect(() => {
    const list = listRef.current;
    if (!list || messages.length === 0) return;
    list.scrollTo({
      top: list.scrollHeight,
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
    });
  }, [messages, thinking, keyboardInset]);

  const layers = useMemo(
    () => buildStrataLayers(dailyLogs[selectedDate]),
    [dailyLogs, selectedDate]
  );
  const remaining = useAnimatedNumber(liveSnapshot.remainingKcal);
  const above = remaining < 0;
  const isToday = selectedDate === toLocalDateKey();
  const dayLabel = isToday
    ? 'today'
    : `on ${new Date(`${selectedDate}T12:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`;
  const firstName = (userDoc.profile.displayName || '').split(' ')[0];
  const prompts = getPrompts(liveSnapshot.unitSystem);

  const ask = (text: string) => {
    if (thinking || !text.trim()) return;
    setInput('');
    void send(text);
  };

  return (
    <div
      ref={panelRef}
      role={open ? 'dialog' : undefined}
      aria-modal={open || undefined}
      aria-label="Coach"
      inert={!open}
      tabIndex={-1}
      className={`fixed inset-0 z-50 mx-auto w-full max-w-[430px] flex flex-col bg-canvas focus:outline-none ${
        open ? 'animate-sheet-up' : 'mf-sheet-exit'
      }`}
      style={{ paddingBottom: keyboardInset }}
    >
      <div
        className={`shrink-0 pt-[max(20px,env(safe-area-inset-top))] ${keyboardInset ? 'hidden' : ''}`}
      >
        <div className="px-5 pb-3">
          <div
            data-testid="coach-remaining"
            className="text-[clamp(56px,20vw,84px)] leading-[0.92] font-extrabold tracking-[-0.025em] nums"
            style={{ fontStretch: '118%' }}
          >
            {Math.abs(remaining).toLocaleString('en-US')}
          </div>
          <div className="mt-2 text-[17px] font-medium text-ink-dim">
            {above ? `calories above target ${dayLabel}` : `calories left ${dayLabel}`}
          </div>
        </div>
        <DayStrata layers={layers} targetKcal={liveSnapshot.calorieTarget} />
      </div>

      <div className="flex-1 min-h-0 bg-deep flex flex-col">
        <header className="shrink-0 flex items-center gap-2.5 pl-5 pr-3 pt-3 pb-1">
          <CoachMark className="w-6 h-6" />
          <h2 className="mf-display-title text-[22px] leading-7 flex-1">Coach</h2>
          <button
            type="button"
            onClick={closeCoach}
            aria-label="Close Coach"
            className="mf-press w-11 h-11 rounded-full flex items-center justify-center text-ink cursor-pointer"
          >
            <ChevronDown className="w-6 h-6" />
          </button>
        </header>

        <div
          ref={listRef}
          aria-live="polite"
          className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-5 pt-2 pb-4 space-y-5"
        >
          <p className="text-[16px] leading-[1.45] text-ink">
            {isChatGeminiConfigured
              ? `Hi${firstName ? ` ${firstName}` : ''}. Ask about your food or training, or tell me what to change in your plan.`
              : "I can't chat freely right now, but I can still read your log and make changes. Try one of these."}
          </p>
          {messages.map((msg) => (
            <CoachMessageRow
              key={msg.id}
              msg={msg}
              snapshot={liveSnapshot}
              busy={thinking}
              onUndo={() => msg.undoSnapshot && undo(msg.id, msg.undoSnapshot)}
              onRetry={() => msg.retryPrompt && ask(msg.retryPrompt)}
              onNavigate={(dest) => {
                closeCoach();
                onNavigate(dest);
              }}
            />
          ))}
          {thinking && (
            <div role="img" aria-label="Coach is thinking" className="w-9 space-y-[3px]">
              {(['protein', 'fat', 'carbs'] as const).map((channel, i) => (
                <div
                  key={channel}
                  className="mf-layer-stack h-1.5 rounded-full"
                  style={
                    {
                      backgroundColor: `var(--color-${channel})`,
                      '--stagger': `${(2 - i) * 150}ms`,
                    } as React.CSSProperties
                  }
                />
              ))}
            </div>
          )}
        </div>

        <div className="shrink-0 pt-2 pb-[max(20px,env(safe-area-inset-bottom))] space-y-3">
          <div
            role="group"
            aria-label="Suggested questions"
            className={`px-5 flex gap-2 ${
              messages.length === 0
                ? 'flex-wrap [@media(max-height:640px)]:flex-nowrap overflow-x-auto no-scrollbar'
                : 'overflow-x-auto no-scrollbar'
            }`}
          >
            {prompts.map((prompt) => (
              <button
                key={prompt}
                type="button"
                disabled={thinking}
                onClick={() => ask(prompt)}
                className="mf-press shrink-0 h-11 px-4 rounded-full bg-surface-2 hover:bg-surface-3 text-[14px] font-semibold text-ink whitespace-nowrap cursor-pointer disabled:opacity-60"
              >
                {prompt}
              </button>
            ))}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              ask(input);
            }}
            className="px-5 flex items-center gap-2.5"
          >
            <input
              type="text"
              aria-label="Message Coach"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask or change your plan"
              autoComplete="off"
              enterKeyHint="send"
              className="flex-1 min-w-0 h-[52px] px-4 rounded-[14px] bg-surface-1 text-[16px] text-ink placeholder:text-ink-faint"
            />
            <button
              type="submit"
              disabled={thinking || !input.trim()}
              aria-label="Send to Coach"
              className="mf-press w-[52px] h-[52px] rounded-[14px] bg-ink text-on-ink flex items-center justify-center shrink-0 cursor-pointer disabled:bg-surface-2 disabled:text-ink-faint"
            >
              <ArrowUp className="w-6 h-6 stroke-[2.4]" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

const CoachMessageRow: React.FC<{
  msg: CoachMessage;
  snapshot: React.ComponentProps<typeof CoachTelemetryCard>['snapshot'];
  busy: boolean;
  onUndo: () => void;
  onRetry: () => void;
  onNavigate: (dest: BuddyDestination) => void;
}> = ({ msg, snapshot, busy, onUndo, onRetry, onNavigate }) => {
  if (msg.role === 'user') {
    return (
      <div className="flex justify-end mf-bubble-in">
        <div className="max-w-[82%] rounded-[18px] rounded-br-md bg-surface-2 px-4 py-2.5 text-[16px] leading-[1.45] whitespace-pre-line break-words">
          {msg.text}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3 mf-bubble-in">
      <p className="text-[16px] leading-[1.45] text-ink whitespace-pre-line break-words">{msg.text}</p>

      {msg.changes && msg.changes.length > 0 && (
        <div className="rounded-[20px] bg-surface-1 p-4 space-y-3.5">
          <ul className={`grid gap-2.5 ${msg.changes.length > 1 ? 'grid-cols-2' : ''}`}>
            {msg.changes.map((change, i) => (
              <li key={i} className="min-w-0 rounded-[14px] bg-surface-2 px-3.5 py-3">
                <div className="text-[13px] text-ink-dim break-words">{change.label}</div>
                <div className="text-[17px] leading-snug font-semibold nums break-words">
                  {msg.undone ? change.before : change.after}
                </div>
                <div className="text-[13px] text-ink-dim nums break-words">
                  {msg.undone ? 'Change undone' : `was ${change.before}`}
                </div>
              </li>
            ))}
          </ul>
          {msg.undoSnapshot && !msg.undone && (
            <button
              type="button"
              onClick={onUndo}
              className="mf-press w-full h-12 rounded-[14px] bg-surface-2 hover:bg-surface-3 text-[16px] font-semibold text-ink cursor-pointer"
            >
              Undo
            </button>
          )}
        </div>
      )}

      {msg.visualCard && <CoachTelemetryCard kind={msg.visualCard} snapshot={snapshot} />}

      {msg.destination && BUDDY_DESTINATIONS[msg.destination] && (
        <button
          type="button"
          onClick={() => onNavigate(msg.destination!)}
          className="mf-press h-11 px-4 rounded-[14px] bg-ink text-on-ink text-[15px] font-semibold inline-flex items-center gap-2 cursor-pointer"
        >
          Open {BUDDY_DESTINATIONS[msg.destination].label}
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </button>
      )}

      {msg.apiError && isChatGeminiConfigured && msg.retryPrompt && (
        <div className="flex items-center gap-3 text-[14px] text-ink-dim">
          <span className="flex-1">The AI didn't answer, so this came from your log.</span>
          <button
            type="button"
            onClick={onRetry}
            disabled={busy}
            className="mf-press h-11 px-4 rounded-full bg-surface-2 hover:bg-surface-3 font-semibold text-ink shrink-0 cursor-pointer disabled:opacity-60"
          >
            Try again
          </button>
        </div>
      )}
    </div>
  );
};
