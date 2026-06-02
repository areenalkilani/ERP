import { Component } from 'react';

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
          <div className="max-w-2xl rounded-lg border border-red-200 bg-white p-6 shadow-soft">
            <h1 className="text-xl font-semibold text-red-700">Application error</h1>
            <p className="mt-2 text-sm text-slate-600">
              The app stopped while loading. This message replaces the blank screen so the issue can be fixed.
            </p>
            <pre className="mt-4 max-h-72 overflow-auto rounded-md bg-slate-950 p-4 text-xs text-white">
              {this.state.error?.message ?? String(this.state.error)}
            </pre>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
