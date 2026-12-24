import { StyleSheet } from 'react-native';

/** Text and header styles shared by the home dashboard cards. */
export const cardStyles = StyleSheet.create({
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  cardHeading: {
    fontSize: 15,
    fontWeight: '700',
    color: '#F8FAFC',
    marginBottom: 6,
  },
  itemTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#F8FAFC',
  },
  itemSub: {
    fontSize: 13,
    color: '#94A3B8',
    lineHeight: 18,
  },
});
