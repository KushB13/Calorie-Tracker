import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, ArrowUp, ChevronDown } from 'lucide-react';
import { StackingMark } from '@/components/ui/StackingLayers';
import { CoachChoices, CoachHabitIdeas } from '@/components/coach/CoachHabits';
import { CoachMark } from '@/components/coach/CoachMark';
import { CoachTelemetryCard } from '@/components/coach/CoachTelemetryCard';
import { Crest } from '@/components/strata/Ground';
import { DayStrata } from '@/components/coach/DayStrata';
import { useCoachConversation } from '@/components/coach/useCoachConversation';
import { useAnimatedNumber } from '@/components/ui/useAnimatedNumber';
import { useExitPresence } from '@/components/ui/useExitPresence';
import { useModalFocusTrap } from '@/components/ui/useModalFocusTrap';
import { BUDDY_DESTINATIONS, type BuddyDestination } from '@/lib/buddyEngine';
import type { HabitChoice } from '@/lib/coachHabits';
import { buildStrataLayers } from '@/lib/strataEngine';
import { isGeminiChannelConfigured } from '@/services/aiService';
import { useAppStore } from '@/store/useAppStore';
import { useCoachStore, type CoachMessage } from '@/store/useCoachStore';
import { prefersReducedMotion } from '@/utils/a11y';
import { toLocalDateKey } from '@/utils/date';

export interface CoachSheetProps {
  onNavigate: (dest: BuddyDestination) => void;
}

/** Slides Coach up over whatever tab is open, and away again (docs/design.md). */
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
    'Suggest a new habit',
  ];
}

export const CoachPanel: React.FC<{
  open: boolean;
  onNavigate: (dest: BuddyDestination) => void;
}> = ({ open, onNavigate }) => {
  const closeCoach = useCoachStore((s) => s.closeCoach);
  const { messages, thinking, liveSnapshot, send, undo, choose, toggleIdea, userDoc, selectedDate, dailyLogs } =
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

  // Follows the newest message. A tap on something further up stays where it is.
  const newest = messages.at(-1);
  useEffect(() => {
    const list = listRef.current;
    if (!list || !newest) return;
    list.scrollTo({
      top: list.scrollHeight,
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
    });
  }, [newest, thinking, keyboardInset]);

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
        <div className="px-5 pb-3 big:flex big:flex-wrap big:items-baseline big:gap-x-3">
          <div
            data-testid="coach-remaining"
            className="mf-hero nums text-[clamp(56px,20vw,84px)] big:!text-[2rem]"
          >
            {Math.abs(remaining).toLocaleString('en-US')}
          </div>
          <div className="mt-2 big:mt-0 text-[1.0625rem] font-medium text-ink-dim">
            {above ? `calories above target ${dayLabel}` : `calories left ${dayLabel}`}
          </div>
        </div>
        <DayStrata layers={layers} targetKcal={liveSnapshot.calorieTarget} />
      </div>

      <div className="relative flex-1 min-h-0 bg-deep flex flex-col">
        {!keyboardInset && <Crest tone="deep" seed={5.3} height={14} />}
        <header className="shrink-0 flex items-center gap-2.5 px-5 pt-3 pb-1">
          <CoachMark className="w-6 h-6" />
          <h2 className="mf-bed-title flex-1">Coach</h2>
          <button
            type="button"
            onClick={closeCoach}
            aria-label="Close Coach"
            className="mf-press mf-chip mf-chip-icon"
          >
            <ChevronDown className="w-5 h-5" />
          </button>
        </header>

        <div
          ref={listRef}
          aria-live="polite"
          // A gap, not margins: with reduced motion a margin eases in after the list has scrolled
          className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-5 pt-2 pb-4 flex flex-col gap-5"
        >
          <p className="text-[1rem] leading-[1.45] text-ink">
            {isGeminiChannelConfigured('chat')
              ? `Hi${firstName ? ` ${firstName}` : ''}. Ask about your food, training or habits, or tell me what to change in your plan.`
              : "I can't chat freely right now, but I can still read your log and make changes. Try one of these."}
          </p>
          {messages.map((msg) => (
            <CoachMessageRow
              key={msg.id}
              msg={msg}
              snapshot={liveSnapshot}
              busy={thinking}
              onUndo={() => undo(msg)}
              onChoose={(choice) => choose(msg, choice)}
              onIdea={(index, added) => toggleIdea(msg, index, added)}
              onRetry={() => msg.retryPrompt && ask(msg.retryPrompt)}
              onNavigate={(dest) => {
                closeCoach();
                onNavigate(dest);
              }}
            />
          ))}
          {thinking && (
            <div role="img" aria-label="Coach is thinking">
              <StackingMark className="w-9" />
            </div>
          )}
        </div>

        <div className="shrink-0 pt-2 pb-[max(20px,env(safe-area-inset-bottom))] space-y-3">
          <div
            role="group"
            aria-label="Suggested questions"
            className={`px-5 flex gap-2 ${
              messages.length === 0
                ? 'flex-wrap [@media(max-height:640px)]:flex-nowrap big:flex-nowrap overflow-x-auto no-scrollbar'
                : 'overflow-x-auto no-scrollbar'
            }`}
          >
            {prompts.map((prompt) => (
              <button
                key={prompt}
                type="button"
                disabled={thinking}
                onClick={() => ask(prompt)}
                className="mf-press mf-chip shrink-0 !whitespace-nowrap min-h-11 disabled:opacity-60"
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
              className="mf-field flex-1 min-w-0 !min-h-[52px]"
            />
            <button
              type="submit"
              disabled={thinking || !input.trim()}
              aria-label="Send to Coach"
              className="mf-press mf-btn-white w-[52px] min-h-[52px] flex items-center justify-center shrink-0"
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
  onChoose: (choice: HabitChoice) => void;
  onIdea: (index: number, added: boolean) => void;
  onRetry: () => void;
  onNavigate: (dest: BuddyDestination) => void;
}> = ({ msg, snapshot, busy, onUndo, onChoose, onIdea, onRetry, onNavigate }) => {
  if (msg.role === 'user') {
    return (
      <div className="flex justify-end mf-settle-in">
        <div className="max-w-[82%] rounded-[18px] rounded-br-md bg-surface-2 px-4 py-2.5 text-[1rem] leading-[1.45] whitespace-pre-line break-words">
          {msg.text}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3 mf-settle-in">
      <p className="text-[1rem] leading-[1.45] text-ink whitespace-pre-line break-words">{msg.text}</p>

      {msg.changes && msg.changes.length > 0 && (
        <div className="border-l-4 border-carbs pl-4">
          <ul className="space-y-3">
            {msg.changes.map((change, i) => (
              <li key={i}>
                <div className="text-[0.9375rem] text-ink-dim break-words">{change.label}</div>
                <div className="text-[clamp(24px,1.5rem,9.2308*var(--frame-vw))] leading-tight font-bold tracking-[-0.02em] nums break-words">
                  {(msg.undone && change.before) || change.after}
                </div>
                {(msg.undone || change.before) && (
                  <div className="text-[0.9375rem] text-ink-dim nums break-words">
                    {msg.undone ? 'Change undone' : `was ${change.before}`}
                  </div>
                )}
              </li>
            ))}
          </ul>
          {(msg.undoSnapshot || msg.habitUndo) && !msg.undone && (
            <button type="button" onClick={onUndo} className="mf-press mf-chip min-h-11 mt-3.5">
              Undo
            </button>
          )}
        </div>
      )}

      {msg.choices && msg.choices.length > 0 && !msg.undone && <CoachChoices choices={msg.choices} onChoose={onChoose} />}
      {msg.ideas && <CoachHabitIdeas ideas={msg.ideas} onIdea={onIdea} />}

      {msg.visualCard && <CoachTelemetryCard kind={msg.visualCard} snapshot={snapshot} />}

      {msg.destination && BUDDY_DESTINATIONS[msg.destination] && (
        <button
          type="button"
          onClick={() => onNavigate(msg.destination!)}
          className="mf-press mf-btn-white min-h-11 px-4 text-[0.9375rem] inline-flex items-center gap-2"
        >
          Open {BUDDY_DESTINATIONS[msg.destination].label}
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </button>
      )}

      {msg.apiError && isGeminiChannelConfigured('chat') && msg.retryPrompt && (
        <div className="flex items-center gap-3 text-[0.875rem] text-ink-dim">
          <span className="flex-1">The AI didn't answer, so this came from your log.</span>
          <button
            type="button"
            onClick={onRetry}
            disabled={busy}
            className="mf-press mf-chip min-h-11 shrink-0 disabled:opacity-60"
          >
            Try again
          </button>
        </div>
      )}
    </div>
  );
};
