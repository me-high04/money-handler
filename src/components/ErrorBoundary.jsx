import { Component } from 'react';

// Dacă ceva crapă într‑un ecran, nu lăsăm pagina albă: arătăm un mesaj și un buton de reîncărcare.
export default class ErrorBoundary extends Component {
  state = { error: null };
  static getDerivedStateFromError(error) { return { error }; }
  componentDidCatch(error, info) { console.error(error, info); }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="card stack" style={{ maxWidth: 520, margin: '40px auto' }}>
        <h2>Ceva n‑a mers cum trebuie</h2>
        <div className="muted small">{String(this.state.error.message || this.state.error)}</div>
        <button type="button" className="btn blue" onClick={() => window.location.reload()}>Reîncarcă</button>
      </div>
    );
  }
}
