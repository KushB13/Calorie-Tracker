import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, Search, ShieldCheck } from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { TelemetryCard } from '@/components/ui/TelemetryCard';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { computeMicronutrientReport } from '@/lib/micronutrientEngine';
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
        microLabel="84-MICRONUTRIENT & DRI TELEMETRY"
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
            <span className="text-[28px] font-bold font-mono-telemetry text-[#50B87F] leading-none">
              {report.overallCoveragePct}%
            </span>
            <span className="text-[12px] text-[#9E9E9E]">
              Personalized DRI ({userDoc.profile.sex === 'female' ? 'Female' : 'Male'},{' '}
              {userDoc.profile.age}y)
              {mode === '7day_avg' ? ` • ${report.daysIncluded}d avg` : ''}
            </span>
          </div>
          <div className="relative w-full">
            <Search className="w-3.5 h-3.5 text-[#7A7A7A] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Filter 84 nutrients..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full h-9 pl-8 pr-3 rounded-xl bg-[#242424] border border-[#333333] text-[12px] text-white placeholder:text-[#7A7A7A]"
            />
          </div>
        </div>

        {/* 5 Category Quick Badges */}
        <div className="grid grid-cols-2 gap-2">
          {report.categories.map((cat) => (
            <button
              key={cat.category}
              type="button"
              onClick={() => toggleCategory(cat.category)}
              className="p-2.5 rounded-xl bg-[#242424] hover:bg-[#2B2B2B] border border-[#303030] text-left cursor-pointer transition-colors"
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-[11px] font-medium text-[#E5E5E5] truncate">{cat.label}</span>
                <span className="text-[10px] font-mono-telemetry text-[#7A7A7A]">
                  ({cat.rows.length})
                </span>
              </div>
              <div
                className="text-[15px] font-bold font-mono-telemetry mt-1"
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
              onClick={() => toggleCategory(cat.category)}
              className="w-full px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-[#242424] transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                {isOpen ? (
                  <ChevronDown className="w-4 h-4 text-[#9E9E9E] shrink-0" />
                ) : (
                  <ChevronRight className="w-4 h-4 text-[#9E9E9E] shrink-0" />
                )}
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: cat.accent }}
                />
                <div className="text-left min-w-0">
                  <div className="text-[14px] font-semibold text-white">
                    {cat.label}{' '}
                    <span className="font-mono-telemetry text-[12px] text-[#9E9E9E]">
                      ({cat.rows.length})
                    </span>
                  </div>
                  <div className="text-[11px] text-[#7A7A7A] truncate">{cat.description}</div>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0 font-mono-telemetry">
                <span
                  className="px-2 py-0.5 rounded-md text-[12px] font-semibold bg-[#242424] border border-[#333333]"
                  style={{ color: cat.accent }}
                >
                  {cat.averageCoveragePct}%
                </span>
              </div>
            </button>

            {isOpen && (
              <div className="border-t border-[#2E2E2E] divide-y divide-[#2A2A2A]">
                {filteredRows.map((row) => {
                  const isExpanded = expandedNutrient === row.definition.key;
                  const isPriority = userDoc.priorityMicronutrients.includes(row.definition.key);
                  const barWidth = Math.min(100, row.percentOfDri);

                  return (
                    <div key={row.definition.key} className="px-4 py-2.5">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedNutrient(isExpanded ? null : row.definition.key)
                        }
                        className="w-full text-left cursor-pointer"
                      >
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="text-[13px] font-medium text-[#E5E5E5] truncate">
                              {row.definition.name}
                            </span>
                            {isPriority && (
                              <span className="px-1.5 py-0.2 rounded bg-[#5B9DF9]/15 text-[#5B9DF9] text-[10px] font-mono-telemetry shrink-0">
                                PINNED
                              </span>
                            )}
                            {row.aboveUpperLimit && (
                              <span className="px-1.5 py-0.2 rounded bg-[#2B2B2B] text-[#B3B3B3] border border-[#3E3E3E] text-[10px] font-mono-telemetry shrink-0">
                                ABOVE UL ({row.upperLimit}
                                {row.definition.unit})
                              </span>
                            )}
                          </div>

                          <div className="flex items-baseline gap-2 shrink-0 font-mono-telemetry text-[12px]">
                            <span className="text-white font-semibold">
                              {row.intake.toLocaleString(undefined, { maximumFractionDigits: 2 })}{' '}
                              <span className="text-[#7A7A7A] font-normal">
                                / {row.target > 0 ? row.target : '—'} {row.definition.unit}
                              </span>
                            </span>
                            <span
                              className="w-11 text-right font-semibold"
                              style={{
                                color:
                                  row.percentOfDri >= 80
                                    ? '#50B87F'
                                    : row.percentOfDri >= 40
                                      ? cat.accent
                                      : '#9E9E9E',
                              }}
                            >
                              {row.percentOfDri}%
                            </span>
                          </div>
                        </div>

                        {/* Progress Bar (Calm Neutral Slate when above UL — never red) */}
                        <div className="w-full h-1.5 rounded-full bg-[#2B2B2B] overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-300"
                            style={{
                              width: `${barWidth}%`,
                              backgroundColor: row.aboveUpperLimit
                                ? '#64748B'
                                : row.percentOfDri >= 100
                                  ? '#50B87F'
                                  : cat.accent,
                            }}
                          />
                        </div>
                      </button>

                      {/* Expandable Top Food Contributors Today */}
                      {isExpanded && (
                        <div className="mt-2.5 p-3 rounded-xl bg-[#242424] border border-[#333333] space-y-2">
                          <p className="text-[11px] text-[#9E9E9E]">
                            {row.definition.description}
                            {row.upperLimit
                              ? ` • Tolerable Upper Limit (UL): ${row.upperLimit} ${row.definition.unit}.`
                              : ''}
                          </p>
                          <div className="type-micro-label text-[#5B9DF9]">
                            TOP FOOD CONTRIBUTORS ({mode === '7day_avg' ? '7-DAY AVG' : 'TODAY'})
                          </div>
                          {row.topContributors.length === 0 ? (
                            <div className="text-[12px] text-[#7A7A7A] flex items-center gap-1.5">
                              <ShieldCheck className="w-3.5 h-3.5" />
                              <span>No food sources logged for this nutrient yet.</span>
                            </div>
                          ) : (
                            <div className="space-y-1">
                              {row.topContributors.map((c) => (
                                <div
                                  key={c.foodName}
                                  className="flex items-center justify-between text-[12px] tabular-telemetry"
                                >
                                  <span className="text-[#E5E5E5] truncate pr-2">{c.foodName}</span>
                                  <span className="font-mono-telemetry text-[#B3B3B3] shrink-0">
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
