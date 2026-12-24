import { Fragment } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { GlassCard } from '@/components/ui/glass';

interface SummaryStripProps {
  nearbyMeals: number;
  activePortions: number;
  claimed: number;
}

/** Three-up stat strip at the top of the dashboard. */
export function SummaryStrip({ nearbyMeals, activePortions, claimed }: SummaryStripProps) {
  const items = [
    { label: 'Nearby Meals', value: nearbyMeals },
    { label: 'Active Portions', value: activePortions },
    { label: 'Claimed', value: claimed },
  ];

  return (
    <GlassCard intensity={34}>
      <View style={styles.summaryRow}>
        {items.map((item, index) => (
          <Fragment key={item.label}>
            {index > 0 ? <View style={styles.summaryDivider} /> : null}
            <View style={styles.summaryItem}>
              <Text style={styles.summaryValue}>{item.value}</Text>
              <Text style={styles.summaryLabel}>{item.label}</Text>
            </View>
          </Fragment>
        ))}
      </View>
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
  },
  summaryItem: {
    alignItems: 'center',
    gap: 2,
  },
  summaryValue: {
    fontSize: 20,
    fontWeight: '700',
    color: '#F8FAFC',
  },
  summaryLabel: {
    fontSize: 11,
    color: '#94A3B8',
  },
  summaryDivider: {
    width: 1,
    height: 28,
    backgroundColor: 'rgba(255,255,255,0.14)',
  },
});
