import React from 'react';

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('ECLIPSE FRONTEND ERROR caught by boundary:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#07182D] text-slate-100 flex flex-col items-center justify-center p-6 font-sans">
          <div className="max-w-md w-full bg-[#050A11] border border-[#C43D3D] rounded-[8px] p-6 shadow-xl">
            <div className="flex items-center gap-2 mb-3">
              <span className="w-2.5 h-2.5 rounded-full bg-[#C43D3D]" />
              <span className="text-xs font-mono font-bold uppercase tracking-widest text-[#C43D3D]">
                SYSTEM RUNTIME ALERT
              </span>
            </div>
            <h1 className="text-lg font-bold text-white mb-2">
              ECLIPSE FRONTEND ERROR
            </h1>
            <p className="text-xs text-slate-400 mb-4">
              An unexpected runtime error occurred in the workstation presentation layer.
            </p>
            {this.state.error && (
              <div className="p-3 bg-[#111A27] border border-[#263548] rounded-[6px] text-xs font-mono text-rose-300 overflow-x-auto mb-4">
                {this.state.error.toString()}
              </div>
            )}
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  this.setState({ hasError: false, error: null });
                  window.location.href = '/login';
                }}
                className="flex-1 h-9 px-3 rounded-[6px] bg-[#1F5E9C] hover:bg-[#184D81] text-white text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer"
              >
                Reset to Station Login
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="h-9 px-3 rounded-[6px] border border-[#263548] bg-[#111A27] hover:bg-[#172232] text-slate-200 text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer"
              >
                Reload Workstation
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
