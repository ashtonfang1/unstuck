import { Component } from 'react';

/**
 * Keeps a rendering error in one view from blanking the whole app.
 * Saved progress in localStorage is never touched by a render error.
 */
export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error) {
    // Keep the details in the console for debugging; the UI stays calm.
    console.error('Unstuck view error:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="card" role="alert" style={{ maxWidth: 620, margin: '32px auto', textAlign: 'center' }}>
          <h2 className="card-title">Something went sideways in this view.</h2>
          <p className="card-sub" style={{ margin: '8px 0 16px' }}>
            Your saved progress is safe in this browser. Reload the page to try again.
          </p>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              this.setState({ hasError: false });
              window.location.reload();
            }}
          >
            Reload the page
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
