import { useEffect, useState } from 'react'
import './LandingPage.css'

type EntryPath = 'owner' | 'team' | 'customer' | 'choose'

const capabilities = [
  { number: '01', title: 'Work orders & tasks', description: 'Create jobs, assign technicians, track progress and keep every repair moving.' },
  { number: '02', title: 'Inventory & supplies', description: 'Monitor stock, record movements and manage supply requests before they slow work down.' },
  { number: '03', title: 'Assets & maintenance', description: 'Keep equipment records, plan maintenance and see what needs attention.' },
  { number: '04', title: 'Team & customers', description: 'Coordinate workshop staff and give customers a clear way to request service.' },
]

const rotatingLines = ['Not the chaos.', 'Not the guesswork.', 'Not the bottlenecks.', 'Not the missed details.', 'Not the back-and-forth.']

const heroImage = 'https://images.unsplash.com/photo-1747999359057-7b5bb6646a12?auto=format&fit=crop&fm=jpg&q=85&w=2200'

export default function LandingPage({ onContinue }: { onContinue: (path?: EntryPath) => void }) {
  const [activeLine, setActiveLine] = useState(0)

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const timer = window.setInterval(() => setActiveLine(current => (current + 1) % rotatingLines.length), 3200)
    return () => window.clearInterval(timer)
  }, [])


  return (
    <main className="public-home">
      <header className="public-home-header">
        <a className="public-home-brand" href="#home" aria-label="WorkshopOS home"><span>WorkshopOS</span></a>
        <nav aria-label="Main navigation"><a href="#capabilities">Platform</a><a href="#workflow">How it works</a></nav>
        <div className="public-home-header-actions"><button type="button" className="public-home-signin" onClick={() => onContinue('choose')}>Sign in <span>→</span></button></div>
      </header>

      <section className="public-home-hero" id="home">
        <div className="public-home-copy">
          <span className="public-home-eyebrow"><i /> WORKSHOP OPERATIONS, CONNECTED</span>
          <h1>Run your workshop.<br /><em className="public-home-rotating-line" aria-label={rotatingLines[activeLine]}>{rotatingLines.map((line, index) => <span key={line} className={index === activeLine ? 'is-active' : ''} aria-hidden="true">{line}</span>)}</em></h1>
          <p>WorkshopOS brings work orders, people, inventory, maintenance and customer requests into one organised workspace.</p>
          <div className="public-home-actions">
            <button type="button" onClick={() => onContinue('owner')}>I'm setting up a workshop <span>→</span></button>
            <a href="#capabilities">Explore the platform</a>
          </div>
          <div className="public-home-entry-links" aria-label="Choose your WorkshopOS access">
            <button type="button" onClick={() => onContinue('owner')}><strong>I'm setting up a workshop</strong><span>Owner registration and sign in</span><b>→</b></button>
            <button type="button" onClick={() => onContinue('team')}><strong>I'm joining a team</strong><span>Use your workshop invitation</span><b>→</b></button>
            <button type="button" onClick={() => onContinue('customer')}><strong>I'm a customer</strong><span>Request service and track repairs</span><b>→</b></button>
          </div>
          <div className="public-home-proof"><span>ONE WORKSPACE</span><b /> <span>CONNECTED OPERATIONS</span><b /> <span>BETTER VISIBILITY</span></div>
        </div>
        <div className="public-home-visual"><img className="public-home-hero-image" src={heroImage} alt="Technician working on industrial equipment in a workshop" loading="eager" /></div>
      </section>

      <section className="public-home-capabilities" id="capabilities">
        <div className="public-home-section-heading"><span>THE WORKSPACE</span><h2>Everything your workshop<br />needs to stay in control.</h2><p>One connected system for the everyday work behind a well-run workshop.</p></div>
        <div className="public-home-capability-grid">{capabilities.map(item => <article key={item.number}><span>{item.number}</span><h3>{item.title}</h3><p>{item.description}</p><b>↗</b></article>)}</div>
      </section>

      <section className="public-home-workflow" id="workflow">
        <div><span>BUILT AROUND YOUR WORKFLOW</span><h2>From the first request<br />to the work completed.</h2></div>
        <p>Bring requests into the workspace, turn approved work into assigned jobs, keep stock and maintenance visible, and give your team a shared view of what happens next.</p>
        <button type="button" onClick={() => onContinue('choose')}>Enter WorkshopOS <span>→</span></button>
      </section>

      <footer className="public-home-footer"><a className="public-home-brand" href="#home"><span>WorkshopOS</span></a><span>Workshop management, made clearer.</span><span>© {new Date().getFullYear()} WorkshopOS</span></footer>
    </main>
  )
}
