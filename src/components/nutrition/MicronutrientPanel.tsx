import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, Pin, Search, ShieldCheck } from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { TelemetryCard } from '@/components/ui/TelemetryCard';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { computeMicronutrientReport } from '@/lib/micronutrientEngine';
import { formatShortDate, toLocalDateKey } from '@/utils/date';
import type { NutrientCategory } from '@/types';

export const MicronutrientPanel: React.FC = () => {
  const userDoc = useAppStore((s) => s.userDoc)!;
  const dailyLogs = useAppStore((s) => s.dailyLogs);
  const selectedDate = useAppStore((s) => s.selectedDate);

  const [mode, setMode] = useState<'daily' | '7day_avg'>('daily');
  const [search, setSearch] = useState('');
  const [openCategories, setOpenCategories] = useState<Record<NutrientCategory, boolean>>({
    vitamins: true,
    minerals: true,
    amino_acids: false,
    fatty_acids: false,
    carbs_bioactives: false,
  });
  const [expandedNutrient, setExpandedNutrient] = useState<string | null>(null);

  const report = useMemo(
    () =>
      computeMicronutrientReport({
        dailyLogs,
        dateKey: selectedDate,
        mode,
        profile: userDoc.profile,
      }),
    [dailyLogs, selectedDate, mode, userDoc.profile]
  );

  const toggleCategory = (cat: NutrientCategory) => {
    setOpenCategories((prev) => ({ ...prev, [cat]: !prev[cat] }));
  };

  const q = search.trim().toLowerCase();

  return (
    <div className="space-y-4">
      {/* Header Summary Card */}
      <TelemetryCard
        title={`Lab Coverage (${report.trackedCount})`}
        rightSlot={
          <SegmentedControl
            size="sm"
            value={mode}
            onChange={setMode}
            options={[
              { value: 'daily', label: 'Daily' },
              { value: '7day_avg', label: '7-Day Avg' },
            ]}
          />
        }
      >
        <div className="space-y-3 mb-3">
          <div className="flex items-baseline gap-2.5 flex-wrap">
            <span className="text-[28px] font-bold nums text-carbs leading-none">
              {report.overallCoveragePct}%
            </span>
            <span className="text-[12px] text-ink-dim">
              Personalized DRI ({userDoc.profile.sex === 'female' ? 'Female' : 'Male'},{' '}
              {userDoc.profile.age}y)
              {mode === '7day_avg' ? ` • ${report.daysIncluded}d avg` : ''}
            </span>
          </div>
          <div className="relative w-full">
            <Search className="w-4 h-4 text-ink-dim absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <input
              type="text"
              aria-label="Filter 84 nutrients"
              placeholder="Filter 84 nutrients..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full h-11 pl-9 pr-3 rounded-full bg-surface-inset border border-edge text-[14px] text-ink placeholder:text-ink-faint"
            />
          </div>
        </div>

        {/* 5 Category Quick Badges */}
        <div className="grid grid-cols-2 gap-2">
          {report.categories.map((cat) => (
            <button
              key={cat.category}
              type="button"
              aria-expanded={openCategories[cat.category]}
              onClick={() => toggleCategory(cat.category)}
              className="p-2.5 rounded-xl bg-surface-inset hover:bg-surface-2 border border-hairline text-left cursor-pointer transition-colors"
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-[12px] font-medium text-ink truncate">{cat.label}</span>
                <span className="text-[12px] nums text-ink-dim">
                  ({cat.rows.length})
                </span>
              </div>
              <div
                className="text-[15px] font-bold nums mt-1"
                style={{ color: cat.accent }}
              >
                {cat.averageCoveragePct}%
              </div>
            </button>
          ))}
        </div>
      </TelemetryCard>

      {/* 5 Collapsible Category Accordions */}
      {report.categories.map((cat) => {
        const filteredRows = q
          ? cat.rows.filter(
              (r) =>
                r.definition.name.toLowerCase().includes(q) ||
                r.definition.shortName.toLowerCase().includes(q)
            )
          : cat.rows;

        if (q && filteredRows.length === 0) return null;
        const isOpen = q ? true : openCategories[cat.category];

        return (
          <div key={cat.category} className="obsidian-card overflow-hidden">
            <button
              type="button"
              aria-expanded={isOpen}
              onClick={() => toggleCategory(cat.category)}
              className="w-full px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-surface-inset transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                {isOpen ? (
                  <ChevronDown className="w-4 h-4 text-ink-dim shrink-0" />
                ) : (
                  <ChevronRight className="w-4 h-4 text-ink-dim shrink-0" />
                )}
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: cat.accent }}
                />
                <div className="text-left min-w-0">
                  <div className="text-[15.5px] font-semibold text-ink">
                    {cat.label}{' '}
                    <span className="nums text-[12px] text-ink-dim">
                      ({cat.rows.length})
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0 nums">
                <span
                  className="text-[14px] font-bold"
                  style={{ color: cat.accent }}
                >
                  {cat.averageCoveragePct}%
                </span>
              </div>
            </button>

            {isOpen && (
              <div className="border-t border-hairline divide-y divide-hairline">
                {filteredRows.map((row) => {
                  const isExpanded = expandedNutrient === row.definition.key;
                  const isPriority = userDoc.priorityMicronutrients.includes(row.definition.key);
                  const barWidth = Math.min(100, row.percentOfDri);

                  return (
                    <div key={row.definition.key} className="px-4 py-2.5">
                      <button
                        type="button"
                        aria-expanded={isExpanded}
                        onClick={() =>
                          setExpandedNutrient(isExpanded ? null : row.definition.key)
                        }
                        className="w-full text-left cursor-pointer"
                      >
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="text-[14px] font-medium text-ink truncate">
                              {row.definition.name}
                            </span>
                            {isPriority && (
                              <Pin
                                className="w-3.5 h-3.5 text-calories shrink-0"
                                aria-label="Pinned nutrient"
                              />
                            )}
                            {row.aboveUpperLimit && (
                              <span className="h-6 inline-flex items-center px-2 rounded-full bg-surface-2 text-ink-dim border border-edge-strong text-[12px] nums shrink-0">
                                Above UL ({row.upperLimit}
                                {row.definition.unit})
                              </span>
                            )}
                          </div>

                          <div className="flex items-baseline gap-2 shrink-0 nums text-[12px]">
                            <span className="text-ink font-semibold">
                              {row.intake.toLocaleString(undefined, { maximumFractionDigits: 2 })}{' '}
                              <span className="text-ink-dim font-normal">
                                / {row.target > 0 ? row.target : '—'} {row.definition.unit}
                              </span>
                            </span>
                            <span
                              className="w-11 text-right font-semibold"
                              style={{
                                color:
                                  row.percentOfDri >= 80
                                    ? 'var(--color-carbs)'
                                    : row.percentOfDri >= 40
                                      ? cat.accent
                                      : 'var(--color-ink-faint)',
                              }}
                            >
                              {row.percentOfDri}%
                            </span>
                          </div>
                        </div>

                        {/* Progress Bar (Calm Neutral Slate when above UL — never red) */}
                        <div className="w-full h-1.5 rounded-full bg-surface-2 overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-300"
                            style={{
                              width: `${barWidth}%`,
                              backgroundColor: row.aboveUpperLimit
                                ? 'var(--color-overflow-accent)'
                                : row.percentOfDri >= 100
                                  ? 'var(--color-carbs)'
                                  : cat.accent,
                            }}
                          />
                        </div>
                      </button>

                      {/* Expandable Top Food Contributors Today */}
                      {isExpanded && (
                        <div className="mt-2.5 p-3 rounded-xl bg-surface-inset border border-edge space-y-2">
                          <p className="text-[12px] text-ink-dim">
                            {row.definition.description}
                            {row.upperLimit
                              ? ` • Tolerable Upper Limit (UL): ${row.upperLimit} ${row.definition.unit}.`
                              : ''}
                          </p>
                          <div className="type-micro-label text-calories">
                            Top food sources (
                            {mode === '7day_avg'
                              ? '7-DAY AVG'
                              : selectedDate === toLocalDateKey()
                                ? 'today'
                                : formatShortDate(selectedDate)}
                            )
                          </div>
                          {row.topContributors.length === 0 ? (
                            <div className="text-[12px] text-ink-dim flex items-center gap-1.5">
                              <ShieldCheck className="w-3.5 h-3.5" />
                              <span>No food sources logged for this nutrient yet.</span>
                            </div>
                          ) : (
                            <div className="space-y-1">
                              {row.topContributors.map((c) => (
                                <div
                                  key={c.foodName}
                                  className="flex items-center justify-between text-[12px] nums"
                                >
                                  <span className="text-ink truncate pr-2">{c.foodName}</span>
                                  <span className="nums text-ink-dim shrink-0">
                                    {c.amount} {row.definition.unit} ({c.percentOfIntake}%)
                                  </span>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};
