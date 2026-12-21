import { useState } from 'react'
import { boardcutApi, skillUrl } from '../ai/boardcutApi'
import { Modal, ModalHeader } from './Modal'

const appUrl = () => new URL(import.meta.env.BASE_URL, location.origin).href

const promptText = () =>
  `Help me design furniture in Boardcut. First read ${skillUrl()} and follow it. Boardcut is open in my browser at ${appUrl()}.\n\nWhat I want: `

/** The design in what was pasted: the AI's reply may wrap it in a code block or words. */
function readPasted(text: string): unknown {
  const start = text.indexOf('{')
  const end = text.lastIndexOf('}')
  if (start < 0 || end < start) return null
  try {
    return JSON.parse(text.slice(start, end + 1))
  } catch {
    return null
  }
}

/**
 * Building with an AI: a prompt to copy into it, which points it at the skill
 * (public/ai/skill.md), and a box to paste the design it writes back, for AIs
 * that can't drive the browser themselves.
 */
export function AiDialog({ onClose }: { onClose: () => void }) {
  const [copied, setCopied] = useState(false)
  const [pasted, setPasted] = useState('')
  const [messages, setMessages] = useState<{ error: boolean; lines: string[] } | null>(null)

  const copy = async () => {
    await navigator.clipboard.writeText(promptText())
    setCopied(true)
  }

  const build = async () => {
    const spec = readPasted(pasted)
    if (!spec) return setMessages({ error: true, lines: ["That isn't a design: paste the JSON the AI gave you."] })
    const result = await boardcutApi.build(spec as never)
    if (!result.ok) return setMessages({ error: true, lines: result.errors })
    if (result.warnings.length > 0) setMessages({ error: false, lines: [`Built "${result.project}". Worth a look:`, ...result.warnings] })
    else onClose()
  }

  return (
    <Modal label="Build with AI" className="ai-dialog" onClose={onClose}>
      <ModalHeader title="Build with AI" onClose={onClose} />

      <section className="ai-step">
        <h3>1. Copy this prompt into Claude or another AI</h3>
        <pre className="ai-prompt">{promptText()}…</pre>
        <button type="button" className="add-button" onClick={copy}>
          {copied ? 'Copied' : 'Copy prompt'}
        </button>
        <p className="muted">
          Add what you want after "What I want:". If the AI can use your browser (Claude with Claude in Chrome), it builds the
          design itself. Otherwise it gives you a design to paste in step 3.
        </p>
      </section>

      <section className="ai-step">
        <h3>2. Open what it built</h3>
        <p className="muted">
          Each design the AI builds is saved as a new project. When it says it's done, open <strong>File → Projects…</strong> (next to
          the project name, top of the sidebar) and click the new project: the newest is at the top. If it built in this tab, it's
          already open.
        </p>
      </section>

      <section className="ai-step">
        <h3>3. No browser access? Paste the design</h3>
        <textarea
          className="ai-paste"
          rows={6}
          placeholder='{ "units": [ … ] }'
          value={pasted}
          onChange={(event) => setPasted(event.target.value)}
        />
        <button type="button" className="add-button" disabled={!pasted.trim()} onClick={build}>
          Build as a new project
        </button>
        {messages && (
          <ul className={messages.error ? 'ai-messages hint-error' : 'ai-messages muted'}>
            {messages.lines.map((line, i) => (
              <li key={i}>{line}</li>
            ))}
          </ul>
        )}
      </section>
    </Modal>
  )
}
