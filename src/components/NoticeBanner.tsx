import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { NoticeLevel, UiNotice } from '@/types/food';

const LEVEL_COLORS: Record<NoticeLevel, { border: string; bg: string; icon: string }> = {
  info: { border: 'rgba(56,189,248,0.5)', bg: 'rgba(15,23,42,0.88)', icon: '#38BDF8' },
  success: { border: 'rgba(52,211,153,0.55)', bg: 'rgba(15,23,42,0.88)', icon: '#34D399' },
  warning: { border: 'rgba(251,191,36,0.55)', bg: 'rgba(15,23,42,0.88)', icon: '#FBBF24' },
  error: { border: 'rgba(248,113,113,0.6)', bg: 'rgba(15,23,42,0.9)', icon: '#F87171' },
};

const LEVEL_ICON: Record<NoticeLevel, keyof typeof Ionicons.glyphMap> = {
  info: 'information-circle',
  success: 'checkmark-circle',
  warning: 'warning',
  error: 'alert-circle',
};

interface NoticeBannerProps {
  notice: UiNotice | null;
  onDismiss: () => void;
}

/**
 * Non-blocking status/feedback banner for async actions and errors.
 */
export function NoticeBanner({ notice, onDismiss }: NoticeBannerProps) {
  if (!notice) return null;
  const palette = LEVEL_COLORS[notice.level];

  return (
    <View
      style={[
        styles.banner,
        { borderColor: palette.border, backgroundColor: palette.bg },
      ]}>
      <Ionicons name={LEVEL_ICON[notice.level]} size={18} color={palette.icon} />
      <Text style={styles.text} numberOfLines={2}>
        {notice.message}
      </Text>
      <Pressable onPress={onDismiss} hitSlop={8}>
        <Ionicons name="close" size={16} color="#94A3B8" />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  text: {
    flex: 1,
    color: '#F8FAFC',
    fontSize: 13,
    fontWeight: '500',
  },
});
