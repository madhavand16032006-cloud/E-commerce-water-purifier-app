import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Droplets } from 'lucide-react-native';
import { MobileAppProvider, useMobileApp } from './src/context/MobileAppContext';
import { RootNavigator } from './src/navigation/RootNavigator';

class MobileErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error?.message || 'Unexpected error' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <View
          style={{
            flex: 1,
            justifyContent: 'center',
            alignItems: 'center',
            padding: 28,
            backgroundColor: '#F4F7FB',
            gap: 14,
          }}
        >
          <View
            style={{
              width: 64,
              height: 64,
              borderRadius: 32,
              backgroundColor: '#EBF3FF',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Droplets color="#0066E6" size={28} />
          </View>
          <Text style={{ fontSize: 20, fontWeight: '800', color: '#0A1D37' }}>
            Something went wrong
          </Text>
          <Text
            style={{
              fontSize: 13,
              lineHeight: 19,
              color: '#475569',
              textAlign: 'center',
              maxWidth: 290,
            }}
          >
            {this.state.message}
          </Text>
          <Pressable
            onPress={() => this.setState({ hasError: false, message: '' })}
            style={{
              backgroundColor: '#0066E6',
              paddingHorizontal: 24,
              paddingVertical: 14,
              borderRadius: 14,
              marginTop: 4,
            }}
          >
            <Text style={{ color: '#FFFFFF', fontWeight: '700', fontSize: 15 }}>
              Reload App
            </Text>
          </Pressable>
        </View>
      );
    }
    return this.props.children;
  }
}

const MobileAppShell: React.FC = () => {
  const { darkMode } = useMobileApp();
  return (
    <>
      <StatusBar style={darkMode ? 'light' : 'dark'} />
      <RootNavigator />
    </>
  );
};

export default function App() {
  return (
    <SafeAreaProvider>
      <MobileErrorBoundary>
        <MobileAppProvider>
          <MobileAppShell />
        </MobileAppProvider>
      </MobileErrorBoundary>
    </SafeAreaProvider>
  );
}
