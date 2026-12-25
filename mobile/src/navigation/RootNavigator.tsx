import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Home,
  Package,
  ShoppingBag,
  User,
  Wrench,
} from 'lucide-react-native';
import { useMobileApp } from '../context/MobileAppContext';
import {
  CustomerAccountScreen,
  CustomerCartScreen,
  CustomerHomeScreen,
  CustomerOrdersScreen,
  OnboardingScreen,
  ServiceMapScreen,
} from '../screens/customer/CustomerScreens';
import { AdminConsoleScreen } from '../screens/admin/AdminScreens';
import { DealerWholesaleScreen } from '../screens/dealer/DealerScreens';
import { cardShadow } from '../theme/tokens';

const Tab = createBottomTabNavigator();

export const RootNavigator: React.FC = () => {
  const { customerCart, colors } = useMobileApp();
  const insets = useSafeAreaInsets();
  const [onboarded, setOnboarded] = useState(false);
  const [dealerMode, setDealerMode] = useState(false);
  const [adminMode, setAdminMode] = useState(false);

  const cartCount = customerCart.reduce((acc, item) => acc + item.quantity, 0);

  if (!onboarded) {
    return (
      <OnboardingScreen
        onContinueCustomer={() => {
          setDealerMode(false);
          setAdminMode(false);
          setOnboarded(true);
        }}
        onContinueDealer={() => {
          setAdminMode(false);
          setDealerMode(true);
          setOnboarded(true);
        }}
      />
    );
  }

  if (adminMode) {
    return <AdminConsoleScreen onBackToCustomer={() => setAdminMode(false)} />;
  }

  if (dealerMode) {
    return <DealerWholesaleScreen onBackToCustomer={() => setDealerMode(false)} />;
  }

  const bottomPad = Math.max(insets.bottom, 10);

  const renderTabIcon = (
    IconComponent: React.ComponentType<{ color?: string; size?: number; strokeWidth?: number }>,
    focused: boolean,
    color: string
  ) => (
    <View
      style={{
        width: 44,
        height: 28,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: focused ? colors.aquaSoft : 'transparent',
      }}
    >
      <IconComponent color={color} size={20} strokeWidth={focused ? 2.4 : 1.9} />
    </View>
  );

  return (
    <NavigationContainer>
      <Tab.Navigator
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: colors.aqua,
          tabBarInactiveTintColor: colors.textMuted,
          tabBarHideOnKeyboard: true,
          tabBarLabelStyle: {
            fontSize: 11,
            fontWeight: '700',
            marginTop: 2,
          },
          tabBarItemStyle: {
            paddingVertical: 4,
          },
          tabBarBadgeStyle: {
            backgroundColor: colors.aqua,
            color: colors.isDark ? '#051324' : '#FFFFFF',
            fontSize: 10,
            fontWeight: '800',
            minWidth: 18,
            height: 18,
            lineHeight: 17,
            borderRadius: 9,
          },
          tabBarStyle: {
            backgroundColor: colors.tabBg,
            borderTopWidth: StyleSheet.hairlineWidth,
            borderTopColor: colors.border,
            height: 62 + bottomPad,
            paddingTop: 6,
            paddingBottom: bottomPad,
            ...cardShadow(colors.isDark, 'md'),
          },
        }}
      >
        <Tab.Screen
          name="Store"
          options={{
            tabBarIcon: ({ focused, color }) => renderTabIcon(Home, focused, color),
          }}
        >
          {({ navigation }) => (
            <CustomerHomeScreen onGoToCart={() => navigation.navigate('Cart')} />
          )}
        </Tab.Screen>
        <Tab.Screen
          name="Cart"
          options={{
            tabBarBadge: cartCount > 0 ? cartCount : undefined,
            tabBarIcon: ({ focused, color }) => renderTabIcon(ShoppingBag, focused, color),
          }}
        >
          {({ navigation }) => (
            <CustomerCartScreen
              onOrderSuccess={() => navigation.navigate('Orders')}
              onGoStore={() => navigation.navigate('Store')}
            />
          )}
        </Tab.Screen>
        <Tab.Screen
          name="Service"
          component={ServiceMapScreen}
          options={{
            tabBarIcon: ({ focused, color }) => renderTabIcon(Wrench, focused, color),
          }}
        />
        <Tab.Screen
          name="Orders"
          options={{
            tabBarIcon: ({ focused, color }) => renderTabIcon(Package, focused, color),
          }}
        >
          {({ navigation }) => (
            <CustomerOrdersScreen onGoStore={() => navigation.navigate('Store')} />
          )}
        </Tab.Screen>
        <Tab.Screen
          name="Account"
          options={{
            tabBarIcon: ({ focused, color }) => renderTabIcon(User, focused, color),
          }}
        >
          {() => (
            <CustomerAccountScreen
              onSwitchToDealer={() => {
                setAdminMode(false);
                setDealerMode(true);
              }}
              onSwitchToAdmin={() => {
                setDealerMode(false);
                setAdminMode(true);
              }}
            />
          )}
        </Tab.Screen>
      </Tab.Navigator>
    </NavigationContainer>
  );
};
