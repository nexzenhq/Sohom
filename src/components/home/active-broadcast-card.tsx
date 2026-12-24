import { Pressable, StyleSheet, Text, View } from 'react-native';

import { cardStyles } from '@/components/home/card-styles';
import { GlassCard } from '@/components/ui/glass';
import type { FoodListing } from '@/types/food';

interface ActiveBroadcastCardProps {
  broadcast: FoodListing | null;
  isBusy: boolean;
  onTogglePause: (broadcast: FoodListing) => void;
  onExtend: (broadcast: FoodListing) => void;
  onEdit: (broadcast: FoodListing) => void;
}

/** The server's live broadcast with pause / extend / edit actions, or an empty hint. */
export function ActiveBroadcastCard({
  broadcast,
  isBusy,
  onTogglePause,
  onExtend,
  onEdit,
}: ActiveBroadcastCardProps) {
  return (
    <GlassCard>
      <View style={cardStyles.sectionHeaderRow}>
        <Text style={cardStyles.cardHeading}>Active Broadcast</Text>
        {broadcast ? <Text style={styles.badgeText}>{broadcast.status.toUpperCase()}</Text> : null}
      </View>
      {broadcast ? (
        <>
          <Text style={cardStyles.itemTitle}>{broadcast.title}</Text>
          <Text style={cardStyles.itemSub}>
            {broadcast.remainingServings}/{broadcast.servings} servings left
          </Text>
          <View style={styles.inlineActions}>
            <Pressable disabled={isBusy} onPress={() => onTogglePause(broadcast)} style={styles.pillBtn}>
              <Text style={styles.pillBtnText}>
                {broadcast.status === 'paused' ? 'Resume' : 'Pause'}
              </Text>
            </Pressable>
            <Pressable disabled={isBusy} onPress={() => onExtend(broadcast)} style={styles.pillBtn}>
              <Text style={styles.pillBtnText}>+30m Extend</Text>
            </Pressable>
            <Pressable
              onPress={() => onEdit(broadcast)}
              style={[styles.pillBtn, styles.pillBtnAccent]}>
              <Text style={styles.pillBtnText}>Edit →</Text>
            </Pressable>
          </View>
        </>
      ) : (
        <Text style={cardStyles.itemSub}>
          No active broadcast yet. Tap Serving Food above to start on the map.
        </Text>
      )}
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#34D399',
  },
  inlineActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 12,
  },
  pillBtn: {
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  pillBtnAccent: {
    borderColor: '#34D399',
    backgroundColor: 'rgba(52,211,153,0.2)',
  },
  pillBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#F8FAFC',
  },
});
