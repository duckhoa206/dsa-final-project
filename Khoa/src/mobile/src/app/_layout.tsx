// Tác giả: Phạm Đức Khoa
// Id: 24149170
// Lần truy cập cuối: 29/12/2026
// Nội dung: Khung ngoài của app: phông chữ, giao diện sáng tối và các màn chi tiết

import { BeVietnamPro_400Regular } from '@expo-google-fonts/be-vietnam-pro/400Regular'
import { BeVietnamPro_600SemiBold } from '@expo-google-fonts/be-vietnam-pro/600SemiBold'
import { BeVietnamPro_700Bold } from '@expo-google-fonts/be-vietnam-pro/700Bold'
import { useFonts } from 'expo-font'
import { SplashScreen, Stack } from 'expo-router'
import { DarkTheme, DefaultTheme, ThemeProvider } from 'expo-router/react-navigation'
import { StatusBar } from 'expo-status-bar'
import { useEffect } from 'react'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { CoreProvider } from '@/core'
import { PromotionBanner } from '@/ui/promotion-banner'
import { headerOptions } from '@/ui/tab-stack'
import { useIsDark, useTheme } from '@/ui/theme'

void SplashScreen.preventAutoHideAsync()

export const unstable_settings = { anchor: '(tabs)' }

export default function RootLayout() {
  const theme = useTheme()
  const dark = useIsDark()
  const [loaded, failed] = useFonts({ BeVietnamPro_400Regular, BeVietnamPro_600SemiBold, BeVietnamPro_700Bold })
  // Thiếu phông thì vẫn chạy bằng phông hệ thống thay vì đứng ở màn chờ.
  const ready = loaded || Boolean(failed)
  useEffect(() => { if (ready) void SplashScreen.hideAsync() }, [ready])
  if (!ready) return null
  const base = dark ? DarkTheme : DefaultTheme
  return <GestureHandlerRootView style={{ flex: 1 }}>
    <ThemeProvider value={{ ...base, colors: {
      ...base.colors, primary: theme.accent, background: theme.background, card: theme.background, text: theme.ink, border: theme.line,
    } }}>
      <CoreProvider>
        <Stack screenOptions={headerOptions(theme)}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false, title: 'Trang chủ' }} />
          <Stack.Screen name="section/[id]" options={{ title: 'Chi tiết khu' }} />
          <Stack.Screen name="ticket/[id]" options={{ title: 'Chi tiết vé' }} />
          <Stack.Screen name="advisor" options={{ title: 'Trợ lý vé' }} />
          <Stack.Screen name="settings" options={{ title: 'Cài đặt' }} />
        </Stack>
        <PromotionBanner />
        <StatusBar style="auto" />
      </CoreProvider>
    </ThemeProvider>
  </GestureHandlerRootView>
}
