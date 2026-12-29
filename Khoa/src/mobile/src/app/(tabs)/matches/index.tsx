// Tác giả: Phạm Đức Khoa
// Id: 24149170
// Lần truy cập cuối: 29/12/2026
// Nội dung: Lịch đấu 104 trận, lọc theo vòng và tìm theo đội

import { Stack } from 'expo-router'
import { useMemo, useState } from 'react'
import { ScrollView, SectionList, View } from 'react-native'
import { stages, useMatches, type Match } from '@/core'
import { Chip, content, Empty, ErrorNotice, Skeleton } from '@/ui/screen'
import { Txt } from '@/ui/text'
import { radius, space, useTheme } from '@/ui/theme'

const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/gi, 'd').toLowerCase()
const weekdays = ['Chủ nhật', 'Thứ hai', 'Thứ ba', 'Thứ tư', 'Thứ năm', 'Thứ sáu', 'Thứ bảy']

function day(date: string) {
  const [year = 0, month = 1, date1 = 1] = date.split('-').map(Number)
  return `${weekdays[new Date(Date.UTC(year, month - 1, date1)).getUTCDay()]}, ${date1}/${month}`
}

function MatchCard({ match }: { match: Match }) {
  const theme = useTheme()
  // Tỉ số dạng "1–2 (hiệp phụ)", phần trong ngoặc xuống dòng dưới.
  const [, score = match.score, note] = match.score.match(/^(.*?)\s*(?:\((.*)\))?$/) ?? []
  const [home = '', away = ''] = score.split(/[–-]/).map(value => value.trim())
  const penalties = match.home_penalties != null && match.away_penalties != null
    ? `Luân lưu ${match.home_penalties}–${match.away_penalties}` : ''
  const extra = penalties || note || (match.extra_time ? 'Hiệp phụ' : '')
  const won = (mine: number, other: number) => mine > other
  const goals = [Number(home), Number(away)] as const
  const kicks = [match.home_penalties ?? 0, match.away_penalties ?? 0] as const
  const teams = [
    { name: match.home, score: home, winner: won(goals[0], goals[1]) || (goals[0] === goals[1] && won(kicks[0], kicks[1])) },
    { name: match.away, score: away, winner: won(goals[1], goals[0]) || (goals[0] === goals[1] && won(kicks[1], kicks[0])) },
  ]
  return <View accessible accessibilityLabel={`Trận ${match.number}, ${match.home} ${score} ${match.away}. ${extra}. ${match.stadium}`}
    style={{ padding: space.l, gap: space.s, borderWidth: 1, borderColor: theme.line, borderRadius: radius.box, borderCurve: 'continuous', backgroundColor: theme.card }}>
    {teams.map(team => <View key={team.name} style={{ flexDirection: 'row', gap: space.m }}>
      <Txt style={{ flex: 1 }} weight={team.winner ? 'bold' : 'regular'}>{team.name}</Txt>
      <Txt digits weight={team.winner ? 'bold' : 'regular'}>{team.score}</Txt>
    </View>)}
    <Txt size="s" color={theme.muted}>
      {[`Trận ${match.number}`, match.group_name || match.stage, extra && extra[0]!.toUpperCase() + extra.slice(1), match.stadium].filter(Boolean).join(', ')}
    </Txt>
  </View>
}

export default function Matches() {
  const theme = useTheme()
  const { data, error, refresh } = useMatches()
  const [stage, setStage] = useState('')
  const [query, setQuery] = useState('')

  const sections = useMemo(() => {
    const words = plain(query.trim())
    const days = new Map<string, Match[]>()
    for (const match of [...data ?? []].sort((a, b) => b.date.localeCompare(a.date) || b.number - a.number)) {
      if ((stage && match.stage !== stage) || (words && !plain(`${match.home} ${match.away} ${match.stadium}`).includes(words))) continue
      days.set(match.date, [...days.get(match.date) ?? [], match])
    }
    return [...days].map(([date, matches]) => ({ date, data: matches }))
  }, [data, stage, query])

  return <>
    <SectionList sections={sections} keyExtractor={match => String(match.number)} renderItem={({ item }) => <MatchCard match={item} />}
      style={{ flex: 1, backgroundColor: theme.background }} contentContainerStyle={[content, { gap: space.m }]}
      contentInsetAdjustmentBehavior="automatic" stickySectionHeadersEnabled={false} initialNumToRender={8}
      keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
      renderSectionHeader={({ section }) => <Txt weight="bold" accessibilityRole="header" style={{ paddingTop: space.s }}>{day(section.date)}</Txt>}
      ListHeaderComponent={<View style={{ gap: space.m }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -space.l }}
          contentContainerStyle={{ paddingHorizontal: space.l, gap: space.s }}>
          {['', ...stages].map(value => <Chip key={value} title={value || 'Tất cả'} selected={stage === value} onPress={() => setStage(value)} />)}
        </ScrollView>
        <ErrorNotice error={error} stale={Boolean(data)} onRetry={() => void refresh()} />
      </View>}
      ListEmptyComponent={data ? <Empty title="Không có trận nào khớp">Thử tên đội khác hoặc chọn lại vòng đấu.</Empty>
        : error ? undefined : <View style={{ gap: space.m }}><Skeleton height={120} /><Skeleton height={120} /><Skeleton height={120} /></View>} />
    <Stack.SearchBar placeholder="Tìm đội hoặc sân" cancelButtonText="Xong" hideWhenScrolling={false}
      onChangeText={event => setQuery(event.nativeEvent.text)} onCancelButtonPress={() => setQuery('')} />
  </>
}
