// app/_layout.js
import { useEffect } from 'react';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts } from 'expo-font';

import { UnifrakturCook_700Bold } from '@expo-google-fonts/unifrakturcook';
import { PirataOne_400Regular } from '@expo-google-fonts/pirata-one';
import { 
  CormorantGaramond_500Medium, 
  CormorantGaramond_600SemiBold 
} from '@expo-google-fonts/cormorant-garamond';
import { Spectral_400Regular } from '@expo-google-fonts/spectral';
import { 
  SpaceMono_400Regular, 
  SpaceMono_700Bold 
} from '@expo-google-fonts/space-mono';

import LoadingScreen from '../src/components/LoadingScreen';

import { TrainingProvider } from '../src/context/TrainingContext';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [fontsLoaded, error] = useFonts({
    UnifrakturCook_700Bold,
    PirataOne_400Regular,
    CormorantGaramond_500Medium,
    CormorantGaramond_600SemiBold,
    Spectral_400Regular,
    SpaceMono_400Regular,
    SpaceMono_700Bold,
    NokiaCellphoneFC: require('../assets/fonts/NokiaCellphoneFC.ttf')
  });

  useEffect(() => {
    if (error) throw error;
  }, [error]);

  useEffect(() => {
    if (fontsLoaded) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded]);

  if (!fontsLoaded) {
    return <LoadingScreen />;
  }

  return (
    <TrainingProvider>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index" />
      </Stack>
    </TrainingProvider>
  );
}