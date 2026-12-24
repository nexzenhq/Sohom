import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';

import { cardStyles } from '@/components/home/card-styles';
import { GlassCard } from '@/components/ui/glass';
import type { ActivityEntry } from '@/types/food';

/** Feed of the latest broadcast / claim actions. */
export function RecentActivityCard({ entries }: { entries: ActivityEntry[] }) {
  return (
    <GlassCard intensity={30}>
      <Text style={cardStyles.cardHeading}>Recent Activity</Text>
      {entries.length === 0 ? (
        <Text style={cardStyles.itemSub}>
          No recent actions yet. Claim a meal or start a broadcast to see updates.
        </Text>
      ) : (
        <View style={styles.activityList}>
          {entries.map((entry) => (
            <View key={entry.id} style={styles.activityRow}>
              <Ionicons name="time-outline" size={14} color="#7DD3FC" />
              <Text style={styles.activityText} numberOfLines={1}>
                {entry.label}
              </Text>
              <Text style={styles.activityTime}>
                {new Date(entry.timestamp).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </Text>
            </View>
          ))}
        </View>
      )}
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  activityList: {
    gap: 8,
    marginTop: 2,
  },
  activityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  activityText: {
    flex: 1,
    fontSize: 13,
    color: '#CBD5E1',
  },
  activityTime: {
    fontSize: 11,
    color: '#64748B',
  },
});
