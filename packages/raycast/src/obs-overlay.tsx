import { Action, ActionPanel, Clipboard, Form, open, showHUD } from '@raycast/api'

interface ObsFormValues {
  channel: string
  scene: string
  bg: string
}

export default function ObsOverlayCommand() {
  const buildUrl = (values: ObsFormValues): string => {
    const params = new URLSearchParams()
    if (values.channel !== 'all') params.set('channel', values.channel)
    if (values.scene !== 'booth') params.set('scene', values.scene)
    if (values.bg !== 'dark') params.set('bg', values.bg)
    const qs = params.toString()
    return qs ? `https://sudo.fm/obs?${qs}` : 'https://sudo.fm/obs'
  }

  return (
    <Form
      actions={
        <ActionPanel>
          <Action.SubmitForm
            title="Copy OBS Browser Source URL"
            onSubmit={async (values: ObsFormValues) => {
              await Clipboard.copy(buildUrl(values))
              await showHUD('OBS overlay URL copied!')
            }}
          />
          <Action.SubmitForm
            title="Preview in Browser"
            onSubmit={async (values: ObsFormValues) => {
              await open(buildUrl(values))
            }}
          />
        </ActionPanel>
      }
    >
      <Form.Dropdown id="channel" title="Channel" defaultValue="beats">
        <Form.Dropdown.Item value="all" title="All" />
        <Form.Dropdown.Item value="study" title="Study" />
        <Form.Dropdown.Item value="beats" title="Beats" />
        <Form.Dropdown.Item value="rain" title="Rain" />
        <Form.Dropdown.Item value="night" title="Night" />
        <Form.Dropdown.Item value="ambient" title="Ambient" />
      </Form.Dropdown>

      <Form.Dropdown id="scene" title="Mini Scene" defaultValue="booth">
        <Form.Dropdown.Item value="booth" title="Radio booth" />
        <Form.Dropdown.Item value="ramen" title="Ramen stand" />
        <Form.Dropdown.Item value="servers" title="Data center" />
        <Form.Dropdown.Item value="study" title="Study" />
        <Form.Dropdown.Item value="0" title="Hidden (text only)" />
      </Form.Dropdown>

      <Form.Dropdown id="bg" title="Card Style" defaultValue="transparent">
        <Form.Dropdown.Item value="transparent" title="Translucent (OBS)" />
        <Form.Dropdown.Item value="dark" title="Solid dark" />
      </Form.Dropdown>
    </Form>
  )
}
