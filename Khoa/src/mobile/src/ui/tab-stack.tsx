// Tác giả: Phạm Đức Khoa
// Id: 24149170
// Lần truy cập cuối: 29/12/2026
// Nội dung: Thanh tiêu đề dùng chung cho các tab

import { Stack } from 'expo-router'
import { fonts, useTheme, type Palette } from './theme'

export const headerOptions = (theme: Palette) => ({
  headerTintColor: theme.accent,
  headerStyle: { backgroundColor: theme.background },
  headerTitleStyle: { fontFamily: fonts.semibold, color: theme.ink },
  headerShadowVisible: false,
  headerBackButtonDisplayMode: 'minimal' as const,
  contentStyle: { backgroundColor: theme.background },
})

export function TabStack({ title }: { title: string }) {
  const theme = useTheme()
  return <Stack screenOptions={{
    ...headerOptions(theme),
    headerLargeTitleEnabled: true,
    headerLargeTitleShadowVisible: false,
    headerLargeStyle: { backgroundColor: theme.background },
    headerLargeTitleStyle: { fontFamily: fonts.bold, color: theme.ink },
  }}>
    <Stack.Screen name="index" options={{ title }} />
  </Stack>
}
