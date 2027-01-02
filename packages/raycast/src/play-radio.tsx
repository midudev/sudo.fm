import { Action, ActionPanel, Icon, List } from '@raycast/api'
import { useFetch } from '@raycast/utils'

interface Track {
  id: string
  title: string
  artist?: string
  duration: number
  genres: string[]
  moods: string[]
}

const CHANNELS = [
  { id: 'all', title: 'All Radio', subtitle: 'Full lofi catalog' },
  { id: 'study', title: 'Study', subtitle: 'Calm chillhop & focus' },
  { id: 'beats', title: 'Beats', subtitle: 'Coding grooves & light boom bap' },
  { id: 'rain', title: 'Rain', subtitle: 'Soft piano for a rainy afternoon' },
  { id: 'night', title: 'Night', subtitle: 'Late-night jazz hop & Rhodes' },
  { id: 'ambient', title: 'Ambient', subtitle: 'Slow ambient textures & piano' },
] as const

const formatDuration = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`

export default function PlayRadioCommand() {
  const { data, isLoading } = useFetch<{ tracks: Track[] }>('https://sudo.fm/catalog.json')
  const tracks = data?.tracks ?? []

  return (
    <List isLoading={isLoading} searchBarPlaceholder="Search sudo.fm channels or tracks...">
      <List.Section title="Channels">
        {CHANNELS.map((ch) => {
          const url = ch.id === 'all' ? 'https://sudo.fm' : `https://sudo.fm/?channel=${ch.id}`
          const liveUrl = ch.id === 'all' ? 'https://sudo.fm/?live=1' : `https://sudo.fm/?channel=${ch.id}&live=1`
          return (
            <List.Item
              key={ch.id}
              icon={Icon.Music}
              title={ch.title}
              subtitle={ch.subtitle}
              actions={
                <ActionPanel>
                  <Action.OpenInBrowser title="Listen on sudo.fm" url={url} />
                  <Action.OpenInBrowser title="Tune Into Live Sync" url={liveUrl} />
                  <Action.CopyToClipboard title="Copy Channel Link" content={url} />
                </ActionPanel>
              }
            />
          )
        })}
      </List.Section>

      <List.Section title={`Tracks (${tracks.length})`}>
        {tracks.map((track) => {
          const url = `https://sudo.fm/?track=${encodeURIComponent(track.id)}`
          return (
            <List.Item
              key={track.id}
              icon={Icon.Play}
              title={track.title}
              subtitle={track.artist ?? 'sudo.fm'}
              accessories={[{ text: formatDuration(track.duration) }]}
              actions={
                <ActionPanel>
                  <Action.OpenInBrowser title="Play Track on sudo.fm" url={url} />
                  <Action.CopyToClipboard title="Copy Track Link" content={url} />
                </ActionPanel>
              }
            />
          )
        })}
      </List.Section>
    </List>
  )
}
