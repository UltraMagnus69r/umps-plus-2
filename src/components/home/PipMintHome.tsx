import { Layers3, Printer, WandSparkles } from 'lucide-react'
import { Link } from 'react-router-dom'
import './pipMintHome.css'

const destinations = [
  {
    title: 'Creator Mode',
    description: 'Build a custom card with step-by-step guidance.',
    to: '/?mode=creator',
    icon: WandSparkles,
  },
  {
    title: 'Advanced Mode',
    description: 'Open the full Studio and fine-tune every detail.',
    to: '/?mode=advanced',
    icon: Layers3,
  },
  {
    title: 'Print Cards',
    description: 'Arrange fronts and backs on print-ready sheets.',
    to: '/print',
    icon: Printer,
  },
] as const

export default function PipMintHome() {
  return (
    <main className="pipmint-home">
      <div className="pipmint-home__fog" aria-hidden="true" />
      <div className="pipmint-home__inner">
        <header className="pipmint-home__intro">
          <img src="/brand/pipmint_emblem_transparent.png" width={74} height={74} alt="" />
          <h1>Pip<span>Mint</span></h1>
          <p>Your studio for custom cards.</p>
        </header>
        <section aria-labelledby="pipmint-workspace-heading">
          <h2 id="pipmint-workspace-heading">What would you like to do today?</h2>
          <div className="pipmint-home__choices">
            {destinations.map(({ title, description, to, icon: Icon }) => (
              <Link className="pipmint-home__choice" key={to} to={to}>
                <span className="pipmint-home__sigil" aria-hidden="true">
                  <Icon size={30} strokeWidth={1.55} />
                </span>
                <span className="pipmint-home__choice-title">{title}</span>
                <span className="pipmint-home__choice-description">{description}</span>
              </Link>
            ))}
          </div>
        </section>
      </div>
    </main>
  )
}
