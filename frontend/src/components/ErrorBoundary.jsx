import { Component } from 'react';

export default class ErrorBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (this.state.failed) {
      return (
        <main className="page">
          <h1>Halaman belum bisa dibuka</h1>
          <button className="button primary" onClick={() => window.location.reload()}>
            Muat ulang
          </button>
        </main>
      );
    }
    return this.props.children;
  }
}
