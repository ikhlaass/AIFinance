// @ts-nocheck
import React, { useEffect, useRef } from 'react';
import { View, TouchableOpacity, StyleSheet, Platform, Animated, Dimensions, Text } from 'react-native';
import { Home, Wallet, PieChart, MessageSquare } from 'lucide-react-native';
import { useAppTheme } from '../contexts/theme-context';

const { width } = Dimensions.get('window');
const TAB_BAR_WIDTH = width - 40; // left 20, right 20
const TAB_COUNT = 4;
const TAB_WIDTH = TAB_BAR_WIDTH / TAB_COUNT;

export default function CustomTabBar({ state, descriptors, navigation }) {
  const { colors, mode } = useAppTheme();
  const slideAnim = useRef(new Animated.Value(0)).current;

  // Filter out 'explore' if it exists
  const visibleRoutes = state.routes.filter(r => r.name !== 'explore');
  const activeIndex = visibleRoutes.findIndex(r => r.name === state.routes[state.index].name);

  useEffect(() => {
    Animated.spring(slideAnim, {
      toValue: activeIndex * TAB_WIDTH,
      useNativeDriver: true,
      friction: 8,
      tension: 65,
    }).start();
  }, [activeIndex]);

  const getIcon = (routeName, focused, color) => {
    const size = focused ? 22 : 21;
    const stroke = focused ? 2.5 : 2;
    switch (routeName) {
      case 'index': return <Home size={size} color={color} strokeWidth={stroke} />;
      case 'wallets': return <Wallet size={size} color={color} strokeWidth={stroke} />;
      case 'portfolio': return <PieChart size={size} color={color} strokeWidth={stroke} />;
      case 'chat': return <MessageSquare size={size} color={color} strokeWidth={stroke} />;
      default: return <Home size={size} color={color} strokeWidth={stroke} />;
    }
  };

  const getLabel = (routeName) => {
    switch (routeName) {
      case 'index': return 'Home';
      case 'wallets': return 'Dompet';
      case 'portfolio': return 'Aset';
      case 'chat': return 'Chat';
      default: return 'Menu';
    }
  };

  // Glass background simulation
  const glassBg = mode === 'dark' ? 'rgba(25, 25, 25, 0.9)' : 'rgba(255, 255, 255, 0.95)';
  // Indicator pill background (like WhatsApp light gray pill)
  const indicatorBg = mode === 'dark' ? 'rgba(255, 255, 255, 0.12)' : 'rgba(0, 0, 0, 0.06)';

  if (state.routes[state.index].name === 'chat') {
    return null;
  }

  return (
    <View style={[styles.wrapper, colors.cardShadow, { backgroundColor: glassBg, borderColor: colors.border }]}>
      <View style={styles.container}>
        {/* Animated Gliding Pill Indicator */}
        <Animated.View 
          style={[
            styles.indicatorWrapper, 
            { width: TAB_WIDTH, transform: [{ translateX: slideAnim }] }
          ]}
        >
          <View style={[styles.indicator, { backgroundColor: indicatorBg }]} />
        </Animated.View>

        {/* Tab Buttons */}
        {visibleRoutes.map((route, index) => {
          const { options } = descriptors[route.key];
          const isFocused = activeIndex === index;

          const onPress = () => {
            const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
            if (!isFocused && !event.defaultPrevented) navigation.navigate(route.name);
          };

          const color = isFocused ? colors.textPrimary : colors.textMuted;

          return (
            <TouchableOpacity
              key={route.key}
              accessibilityRole="button"
              accessibilityState={isFocused ? { selected: true } : {}}
              accessibilityLabel={options.tabBarAccessibilityLabel}
              onPress={onPress}
              style={styles.tabBtn}
              activeOpacity={1}
            >
              {getIcon(route.name, isFocused, color)}
              <Text style={[styles.tabLabel, { color: color, fontWeight: isFocused ? '700' : '500' }]}>
                {getLabel(route.name)}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    bottom: Platform.OS === 'ios' ? 30 : 20,
    left: 20,
    right: 20,
    height: 64, // Thinner profile
    borderRadius: 32,
    borderWidth: 1,
  },
  container: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  tabBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    height: '100%',
    zIndex: 1,
    paddingTop: 2,
  },
  tabLabel: {
    fontSize: 9, // Slightly smaller text to fit
    marginTop: 3,
    letterSpacing: 0.2,
  },
  indicatorWrapper: {
    position: 'absolute',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 0,
    left: 0,
  },
  indicator: {
    width: TAB_BAR_WIDTH / TAB_COUNT - 16,
    height: 52,
    borderRadius: 26, 
  }
});
