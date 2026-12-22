import React from 'react';
import { Row, Rows } from '@/components/strata/Rows';
import type { PlanReason } from '@/types';

/** What each answer did to the training plan. */
export const PlanReasons: React.FC<{ reasons: PlanReason[] }> = ({ reasons }) => (
  <Rows>
    {reasons.map((r) => (
      <Row key={r.title} title={r.title} detail={r.detail} />
    ))}
  </Rows>
);
