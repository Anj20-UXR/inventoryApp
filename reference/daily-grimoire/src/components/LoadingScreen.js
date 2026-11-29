// src/components/LoadingScreen.js
// src/components/LoadingScreen.js
import React from 'react';
import { View, Image, StyleSheet } from 'react-native';
import { Colors } from '../constants/theme';
import splashLogo from '../../assets/images/splash-logo.png';
// import splashLogo from './splash-logo.png';

export default function LoadingScreen() {
  return (
    <View style={styles.container}>
      <Image
        source={splashLogo}
        style={styles.image}
        resizeMode="contain"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.obsidian.base,
    justifyContent: 'center',
    alignItems: 'center',
  },
  image: {
    width: '80%',
    height: '80%',
  },
});