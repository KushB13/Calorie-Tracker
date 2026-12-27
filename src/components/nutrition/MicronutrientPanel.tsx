import React, { useMemo, useState } from 'react';
import { ChevronDown, Pin, Search } from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { LevelBar } from '@/components/strata/Notes';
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
    <div>
      <div className="flex items-end justify-between gap-3">
        <div>
          <div className="mf-hero nums text-[clamp(56px,3.5rem,18.6667*var(--frame-vw))]">{report.overallCoveragePct}%</div>
          <p className="mt-2 text-[0.9375rem] text-ink-dim leading-snug">
            of your daily needs across {report.trackedCount} nutrients
            {mode === '7day_avg' ? `, average of ${report.daysIncluded} days` : ''}
          </p>
        </div>
      </div>
      <div className="mt-5">
        <SegmentedControl
          size="sm"
          fullWidth
          value={mode}
          onChange={setMode}
          options={[
            { value: 'daily', label: 'This day' },
            { value: '7day_avg', label: '7-day average' },
          ]}
        />
      </div>
      <div className="relative mt-3">
        <Search className="w-[18px] h-[18px] text-ink-dim absolute left-4 top-1/2 -translate-y-1/2" aria-hidden="true" />
        <input
          type="text"
          aria-label="Filter 84 nutrients"
          placeholder="Find a nutrient"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="mf-field w-full !pl-11"
        />
      </div>

      <div className="mt-4 divide-y divide-ink/10">
        {report.categories.map((cat) => {
          const rows = q
            ? cat.rows.filter(
                (r) =>
                  r.definition.name.toLowerCase().includes(q) ||
                  r.definition.shortName.toLowerCase().includes(q)
              )
            : cat.rows;
          if (q && rows.length === 0) return null;
          const isOpen = q ? true : openCategories[cat.category];
          return (
            <div key={cat.category}>
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => toggleCategory(cat.category)}
                className="w-full min-h-[64px] flex big:flex-wrap items-center gap-3 text-left cursor-pointer"
              >
                <span className="flex-1 big:basis-full min-w-0">
                  <span className="mf-bed-title !text-[1.125rem]">{cat.label}</span>
                  <span className="block text-[0.875rem] text-ink-dim">{cat.rows.length} nutrients</span>
                </span>
                <span className="text-[1.0625rem] font-bold nums text-ink">{cat.averageCoveragePct}%</span>
                <ChevronDown
                  className="w-4 h-4 text-ink-faint shrink-0"
                  style={{
                    transform: isOpen ? 'rotate(180deg)' : undefined,
                    transition: 'transform var(--dur-ui) var(--ease-out-snappy)',
                  }}
                  aria-hidden="true"
                />
              </button>

              {isOpen && (
                <div className="pb-4">
                  {rows.map((row) => {
                    const isExpanded = expandedNutrient === row.definition.key;
                    const isPriority = userDoc.priorityMicronutrients.includes(row.definition.key);
                    const amount = row.intake.toLocaleString(undefined, { maximumFractionDigits: 2 });
                    return (
                      <div key={row.definition.key}>
                        <button
                          type="button"
                          aria-expanded={isExpanded}
                          onClick={() => setExpandedNutrient(isExpanded ? null : row.definition.key)}
                          className="w-full py-2.5 text-left cursor-pointer"
                        >
                          <span className="flex big:flex-wrap items-baseline justify-between gap-x-3">
                            <span className="min-w-0 text-[0.9375rem] font-medium text-ink truncate">
                              {row.definition.name}
                              {isPriority && (
                                <Pin className="inline w-3.5 h-3.5 ml-1.5 text-ink-dim" aria-label="Pinned nutrient" />
                              )}
                            </span>
                            <span className="shrink-0 text-[0.875rem] nums text-ink-dim">
                              {amount}
                              {row.target > 0 ? ` of ${row.target}` : ''} {row.definition.unit}
                            </span>
                          </span>
                          {/* Above the upper limit is calm grey, never red */}
                          <LevelBar
                            pct={row.percentOfDri}
                            color={
                              row.aboveUpperLimit
                                ? 'overflow-accent'
                                : row.percentOfDri >= 80
                                  ? 'carbs'
                                  : 'calories'
                            }
                            className="mt-2 h-1.5"
                          />
                        </button>
                        {isExpanded && (
                          <div className="mf-split mf-split-new">
                          <div className="pb-4 pt-1 space-y-2.5 text-[0.875rem] leading-snug">
                            <p className="text-ink-soft">
                              {row.definition.description}
                              {row.upperLimit
                                ? ` Safe upper limit: ${row.upperLimit} ${row.definition.unit}.`
                                : ''}
                              {row.aboveUpperLimit ? ' You are above it.' : ''}
                            </p>
                            {row.topContributors.length === 0 ? (
                              <p className="text-ink-dim">Nothing logged has this yet.</p>
                            ) : (
                              row.topContributors.map((c) => (
                                <div key={c.foodName} className="flex justify-between gap-3">
                                  <span className="text-ink truncate">{c.foodName}</span>
                                  <span className="nums text-ink-dim shrink-0">
                                    {c.amount} {row.definition.unit}, {c.percentOfIntake}%
                                  </span>
                                </div>
                              ))
                            )}
                          </div>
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
    </div>
  );
};
