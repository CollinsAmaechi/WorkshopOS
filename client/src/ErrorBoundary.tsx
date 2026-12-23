import { Component, type ErrorInfo, type ReactNode } from 'react'
import './ErrorBoundary.css'

type Props = { children: ReactNode }
type State = { hasError: boolean }

export default class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false }

  static getDerivedStateFromError(): State {
    return { hasError: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('WorkshopOS interface error:', error, info.componentStack)
  }

  render() {
    if (this.state.hasError) {
      return <main className="fatal-error" role="alert">
        <div className="fatal-error-mark">W</div>
        <p className="eyebrow">WORKSHOPOS</p>
        <h1>Something went wrong</h1>
        <p>The page could not be displayed. Your saved workshop data has not been changed by this error.</p>
        <button className="primary-button" onClick={() => window.location.reload()}>Reload application</button>
      </main>
    }

    return this.props.children
  }
}
