import React from 'react';
import { useAnimatedNumber } from '@/components/ui/useAnimatedNumber';

const whole = (n: number) => Math.round(n).toLocaleString('en-US');

/** A number that counts to its new value. On its own, so the screen around it stays still. */
export const CountUp: React.FC<{ value: number; children?: (shown: number) => React.ReactNode }> = ({
  value,
  children = whole,
}) => <>{children(useAnimatedNumber(value))}</>;
