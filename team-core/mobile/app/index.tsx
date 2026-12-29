import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SplashIntro } from '@/components/brand/SplashIntro';
import { useAuth } from '@/modules/auth/auth-context';

export default function IndexGate() {
  const router = useRouter();
  const { user, isLoading } = useAuth();
  const [introDone, setIntroDone] = useState(false);

  const handleFinishIntro = useCallback(() => {
    setIntroDone(true);
  }, []);

  useEffect(() => {
    if (!introDone || isLoading) return;
    if (user) {
      router.replace('/(tabs)/kpis');
    } else {
      router.replace('/login');
    }
  }, [introDone, isLoading, router, user]);

  return (
    <View style={styles.root}>
      <SplashIntro onFinish={handleFinishIntro} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#120D0A',
  },
});
