import { Action, ActionPanel, Clipboard, Form, open, showHUD } from '@raycast/api'

interface FocusFormValues {
  channel: string
  scene: string
  rain: string
  vinyl: string
  brown: string
  live: boolean
  room: string
}

export default function FocusSessionCommand() {
  const buildUrl = (values: FocusFormValues): string => {
    const params = new URLSearchParams()
    if (values.channel && values.channel !== 'all') params.set('channel', values.channel)
    if (values.scene && values.scene !== 'auto') params.set('scene', values.scene)
    if (values.rain !== '0') params.set('rain', values.rain)
    if (values.vinyl !== '0') params.set('vinyl', values.vinyl)
    if (values.brown !== '0') params.set('brown', values.brown)
    if (values.live) params.set('live', '1')
    const cleanRoom = values.room.trim().toLowerCase()
    if (/^[a-z0-9]{4,16}$/.test(cleanRoom)) params.set('room', cleanRoom)
    const qs = params.toString()
    return qs ? `https://sudo.fm/?${qs}` : 'https://sudo.fm'
  }

  return (
    <Form
      actions={
        <ActionPanel>
          <Action.SubmitForm
            title="Launch Focus Atmosphere"
            onSubmit={async (values: FocusFormValues) => {
              await open(buildUrl(values))
            }}
          />
          <Action.SubmitForm
            title="Copy Atmosphere Link"
            onSubmit={async (values: FocusFormValues) => {
              await Clipboard.copy(buildUrl(values))
              await showHUD('Atmosphere link copied!')
            }}
          />
        </ActionPanel>
      }
    >
      <Form.Dropdown id="channel" title="Channel" defaultValue="beats">
        <Form.Dropdown.Item value="all" title="All" />
        <Form.Dropdown.Item value="study" title="Study" />
        <Form.Dropdown.Item value="beats" title="Beats (Coding)" />
        <Form.Dropdown.Item value="rain" title="Rain" />
        <Form.Dropdown.Item value="night" title="Night" />
        <Form.Dropdown.Item value="ambient" title="Ambient & Piano" />
      </Form.Dropdown>

      <Form.Dropdown id="scene" title="Pixel Scene" defaultValue="auto">
        <Form.Dropdown.Item value="auto" title="Random / Time of day" />
        <Form.Dropdown.Item value="study" title="Study" />
        <Form.Dropdown.Item value="ramen" title="Ramen stand" />
        <Form.Dropdown.Item value="cafe" title="Café" />
        <Form.Dropdown.Item value="servers" title="Data center" />
        <Form.Dropdown.Item value="library" title="Library" />
        <Form.Dropdown.Item value="greenhouse" title="Greenhouse" />
        <Form.Dropdown.Item value="neon" title="Neon rooftop" />
        <Form.Dropdown.Item value="booth" title="Radio booth" />
      </Form.Dropdown>

      <Form.Dropdown id="rain" title="Rain" defaultValue="0">
        <Form.Dropdown.Item value="0" title="Off" />
        <Form.Dropdown.Item value="35" title="Soft (35%)" />
        <Form.Dropdown.Item value="65" title="Steady (65%)" />
      </Form.Dropdown>

      <Form.Dropdown id="vinyl" title="Vinyl" defaultValue="0">
        <Form.Dropdown.Item value="0" title="Off" />
        <Form.Dropdown.Item value="40" title="Warm (40%)" />
      </Form.Dropdown>

      <Form.Dropdown id="brown" title="Brown Noise" defaultValue="0">
        <Form.Dropdown.Item value="0" title="Off" />
        <Form.Dropdown.Item value="40" title="Subtle (40%)" />
      </Form.Dropdown>

      <Form.Checkbox id="live" label="Live broadcast (sync with everyone)" defaultValue={false} />
      <Form.TextField id="room" title="Focus Room Code (optional)" placeholder="e.g. team42" />
    </Form>
  )
}
