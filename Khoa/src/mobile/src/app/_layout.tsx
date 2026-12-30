// Tác giả: Phạm Đức Khoa
// Id: 24149170
// Lần truy cập cuối: 30/12/2026
// Nội dung: Khung ngoài của app: phông chữ, giao diện sáng tối và các màn chi tiết

import { BeVietnamPro_400Regular } from '@expo-google-fonts/be-vietnam-pro/400Regular'
import { BeVietnamPro_600SemiBold } from '@expo-google-fonts/be-vietnam-pro/600SemiBold'
import { BeVietnamPro_700Bold } from '@expo-google-fonts/be-vietnam-pro/700Bold'
import { useFonts } from 'expo-font'
import { SplashScreen, Stack } from 'expo-router'
import { DarkTheme, DefaultTheme, ThemeProvider } from 'expo-router/react-navigation'
import { StatusBar } from 'expo-status-bar'
import { useEffect, useState } from 'react'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { CoreProvider } from '@/core'
import { AdvisorBubble } from '@/ui/advisor-bubble'
import { OutcomeDialog } from '@/ui/outcome-dialog'
import { PromotionBanner } from '@/ui/promotion-banner'
import { headerOptions } from '@/ui/tab-stack'
import { loadScheme, useIsDark, useTheme } from '@/ui/theme'

void SplashScreen.preventAutoHideAsync()

export const unstable_settings = { anchor: '(tabs)' }

export default function RootLayout() {
  const theme = useTheme()
  const dark = useIsDark()
  const [loaded, failed] = useFonts({ BeVietnamPro_400Regular, BeVietnamPro_600SemiBold, BeVietnamPro_700Bold })
  // Thiếu phông thì vẫn chạy bằng phông hệ thống thay vì đứng ở màn chờ.
  const [themed, setThemed] = useState(false)
  useEffect(() => { void loadScheme().then(() => setThemed(true)) }, [])
  const ready = themed && (loaded || Boolean(failed))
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
          <Stack.Screen name="notifications" options={{ title: 'Thông báo' }} />
          <Stack.Screen name="settings" options={{ title: 'Cài đặt' }} />
        </Stack>
        <AdvisorBubble />
        <PromotionBanner />
        <OutcomeDialog />
        <StatusBar style={dark ? 'light' : 'dark'} />
      </CoreProvider>
    </ThemeProvider>
  </GestureHandlerRootView>
}
