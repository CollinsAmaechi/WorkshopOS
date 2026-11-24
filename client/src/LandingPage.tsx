import { useEffect, useState } from 'react'
import './LandingPage.css'
import BrandMark from './components/BrandMark'

const capabilities = [
  { number: '01', title: 'Work orders & tasks', description: 'Create jobs, assign technicians, track progress and keep every repair moving.' },
  { number: '02', title: 'Inventory & supplies', description: 'Monitor stock, record movements and manage supply requests before they slow work down.' },
  { number: '03', title: 'Assets & maintenance', description: 'Keep equipment records, plan maintenance and see what needs attention.' },
  { number: '04', title: 'Team & customers', description: 'Coordinate workshop staff and give customers a clear way to request service.' },
]

const rotatingLines = ['Not the chaos.', 'Not the guesswork.', 'Not the bottlenecks.', 'Not the missed details.', 'Not the back-and-forth.']

export default function LandingPage({ onContinue }: { onContinue: () => void }) {
  const [activeLine, setActiveLine] = useState(0)

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const timer = window.setInterval(() => {
      setActiveLine(current => (current + 1) % rotatingLines.length)
    }, 3200)
    return () => window.clearInterval(timer)
  }, [])

  return (
    <main className="public-home">
      <header className="public-home-header">
        <a className="public-home-brand" href="#home" aria-label="WorkshopOS home">
          <BrandMark /><span>WorkshopOS</span>
        </a>
        <nav aria-label="Main navigation">
          <a href="#capabilities">Platform</a>
          <a href="#workflow">How it works</a>
        </nav>
        <div className="public-home-header-actions"><button type="button" className="public-home-theme-toggle" onClick={() => { const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; document.documentElement.dataset.theme = next; document.documentElement.style.colorScheme = next; window.localStorage.setItem('workshopos-theme', next); window.dispatchEvent(new CustomEvent('workshopos-theme-change', { detail: next })) }} aria-label="Toggle colour theme" title="Toggle colour theme"><span aria-hidden="true">◐</span><small>Theme</small></button><button type="button" className="public-home-signin" onClick={onContinue}>Sign in <span>→</span></button></div>
      </header>

      <section className="public-home-hero" id="home">
        <div className="public-home-copy">
          <span className="public-home-eyebrow"><i /> WORKSHOP OPERATIONS, CONNECTED</span>
          <h1>Run your workshop.<br /><em className="public-home-rotating-line" aria-label={rotatingLines[activeLine]}>{rotatingLines.map((line, index) => <span key={line} className={index === activeLine ? 'is-active' : ''} aria-hidden="true">{line}</span>)}</em></h1>
          <p>WorkshopOS brings work orders, people, inventory, maintenance and customer requests into one organised workspace.</p>
          <div className="public-home-actions">
            <button type="button" onClick={onContinue}>Get started <span>→</span></button>
            <a href="#capabilities">Explore the platform</a>
          </div>
          <div className="public-home-proof"><span>ONE WORKSPACE</span><b /> <span>CONNECTED OPERATIONS</span><b /> <span>BETTER VISIBILITY</span></div>
        </div>
        <div className="public-home-visual" aria-label="WorkshopOS operational dashboard preview">
          <div className="public-home-window">
            <div className="public-home-windowbar"><span /><span /><span /><small>WORKSHOP OVERVIEW</small></div>
            <div className="public-home-windowbody">
              <aside><BrandMark /><i /><i /><i /><i /><i /></aside>
              <div className="public-home-preview">
                <span>WORKSPACE / OVERVIEW</span><strong>Operations at a glance</strong>
                <div className="public-home-preview-metrics"><i /><i /><i /></div>
                <div className="public-home-preview-panels"><i /><i /></div>
                <div className="public-home-preview-lines"><i /><i /><i /><i /></div>
              </div>
            </div>
          </div>
          <div className="public-home-float public-home-float-one"><b>↗</b><span>Work orders</span><strong>In one place</strong></div>
          <div className="public-home-float public-home-float-two"><b>✓</b><span>Workshop visibility</span><strong>Clearer decisions</strong></div>
        </div>
      </section>

      <section className="public-home-capabilities" id="capabilities">
        <div className="public-home-section-heading"><span>THE WORKSPACE</span><h2>Everything your workshop<br />needs to stay in control.</h2><p>One connected system for the everyday work behind a well-run workshop.</p></div>
        <div className="public-home-capability-grid">
          {capabilities.map(item => <article key={item.number}><span>{item.number}</span><h3>{item.title}</h3><p>{item.description}</p><b>↗</b></article>)}
        </div>
      </section>

      <section className="public-home-workflow" id="workflow">
        <div><span>BUILT AROUND YOUR WORKFLOW</span><h2>From the first request<br />to the work completed.</h2></div>
        <p>Bring requests into the workspace, turn approved work into assigned jobs, keep stock and maintenance visible, and give your team a shared view of what happens next.</p>
        <button type="button" onClick={onContinue}>Enter WorkshopOS <span>→</span></button>
      </section>

      <footer className="public-home-footer"><a className="public-home-brand" href="#home"><BrandMark /><span>WorkshopOS</span></a><span>Workshop management, made clearer.</span><span>© {new Date().getFullYear()} WorkshopOS</span></footer>
    </main>
  )
}
