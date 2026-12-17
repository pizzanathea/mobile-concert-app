import {
  TabList,
  TabSlot,
  TabTrigger,
  Tabs,
  type TabTriggerSlotProps,
} from 'expo-router/ui';
import { Compass, House, Ticket, User, type LucideIcon } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export default function AppTabs() {
  const insets = useSafeAreaInsets();

  return (
    <Tabs>
      <TabSlot style={{ height: '100%' }} />
      <View
        pointerEvents="none"
        style={[styles.brandOverlay, { paddingBottom: Math.max(insets.bottom, 8) }]}>
        <View style={styles.brandContent}>
          <Text style={styles.wordmarkText}>
            Z<Text style={styles.wordmarkGold}>FEST</Text>
          </Text>
        </View>
      </View>
      <TabList style={[styles.tabBar, { paddingBottom: Math.max(insets.bottom, 8) }]}>
        <TabTrigger name="home" href="/(tabs)" asChild>
          <TabButton icon={House}>Home</TabButton>
        </TabTrigger>
        <TabTrigger name="explore" href="/explore" asChild>
          <TabButton icon={Compass}>Explore</TabButton>
        </TabTrigger>
        <TabTrigger name="tickets" href="/tickets" asChild>
          <TabButton icon={Ticket}>Tickets</TabButton>
        </TabTrigger>
        <TabTrigger name="profile" href="/profile" asChild>
          <TabButton icon={User}>Profile</TabButton>
        </TabTrigger>
      </TabList>
    </Tabs>
  );
}

type TabButtonProps = Omit<TabTriggerSlotProps, 'ref'> & {
  children?: string;
  icon: LucideIcon;
  isFocused?: boolean;
};

function TabButton({ children, icon: Icon, isFocused, ...props }: TabButtonProps) {
  const color = isFocused ? '#FBBF24' : '#A1A1AA';

  return (
    <Pressable
      {...props}
      accessibilityRole="tab"
      style={({ pressed }) => [styles.tabButton, pressed && styles.pressed]}>
      <Icon color={color} size={17} strokeWidth={2} />
      <Text style={[styles.tabLabel, { color }]}>{children}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    left: 0,
    maxWidth: 640,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#303030',
    backgroundColor: '#0B0B0B',
    paddingTop: 10,
    paddingHorizontal: 20,
    paddingLeft: 100,
  },
  brandOverlay: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#262626',
    backgroundColor: '#080706',
    paddingTop: 10,
    paddingHorizontal: 20,
  },
  brandContent: {
    width: '100%',
    maxWidth: 640,
    flexDirection: 'row',
    alignItems: 'center',
  },
  wordmarkText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '900',
    letterSpacing: 1.2,
  },
  wordmarkGold: {
    color: '#FBBF24',
  },
  tabButton: {
    minWidth: 60,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    paddingVertical: 2,
  },
  tabLabel: {
    fontSize: 10,
    fontWeight: '600',
  },
  pressed: {
    opacity: 0.65,
  },
});
