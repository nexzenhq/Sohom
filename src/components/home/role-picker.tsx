import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { GlassButton } from '@/components/ui/glass';
import type { FoodRole, Role } from '@/types/food';

const ROLE_OPTIONS: {
  role: Role;
  title: string;
  description: string;
  icon: ComponentProps<typeof Ionicons>['name'];
  accent: string;
  iconBg: string;
}[] = [
  {
    role: 'looking',
    title: 'Looking for Food',
    description: 'Discover nearby meals & open live map immediately',
    icon: 'search',
    accent: '#38BDF8',
    iconBg: 'rgba(56,189,248,0.2)',
  },
  {
    role: 'serving',
    title: 'Serving Food',
    description: 'Share available food & open live broadcast map',
    icon: 'fast-food',
    accent: '#34D399',
    iconBg: 'rgba(52,211,153,0.2)',
  },
];

interface RolePickerProps {
  role: FoodRole;
  onSelect: (role: Role) => void;
}

/** "Looking" / "Serving" role buttons. The active role shows a checkmark. */
export function RolePicker({ role, onSelect }: RolePickerProps) {
  return (
    <View style={styles.roleStack}>
      {ROLE_OPTIONS.map((option) => {
        const isActive = role === option.role;
        return (
          <GlassButton
            key={option.role}
            onPress={() => onSelect(option.role)}
            selected={isActive}
            accentColor={option.accent}>
            <View style={styles.roleContent}>
              <View style={[styles.roleIconBox, { backgroundColor: option.iconBg }]}>
                <Ionicons name={option.icon} size={24} color={option.accent} />
              </View>
              <View style={styles.roleTextCol}>
                <Text style={styles.roleTitle}>{option.title}</Text>
                <Text style={styles.roleDesc}>{option.description}</Text>
              </View>
              <Ionicons
                name={isActive ? 'checkmark-circle' : 'chevron-forward'}
                size={22}
                color={isActive ? option.accent : '#94A3B8'}
              />
            </View>
          </GlassButton>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  roleStack: {
    gap: 12,
  },
  roleContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  roleIconBox: {
    width: 48,
    height: 48,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  roleTextCol: {
    flex: 1,
    gap: 3,
  },
  roleTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#F8FAFC',
  },
  roleDesc: {
    fontSize: 13,
    color: '#CBD5E1',
    lineHeight: 18,
  },
});
