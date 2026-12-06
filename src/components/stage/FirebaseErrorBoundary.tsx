import React from 'react';

interface FirebaseErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class FirebaseErrorBoundary extends React.Component<
  { children: React.ReactNode },
  FirebaseErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): FirebaseErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'An unexpected application error occurred.'
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-dvh w-full flex-col items-center justify-center bg-[#09030e] p-6 text-center text-white">
          <div className="liquid-glass max-w-md rounded-3xl p-6">
            <h2 className="font-[family-name:var(--font-display)] text-lg font-extrabold text-[#fbcfe8]">
              Something went wrong
            </h2>
            <p className="mt-2 break-words text-xs text-white/75">{this.state.message}</p>
            <button
              type="button"
              onClick={() => this.setState({ hasError: false, message: '' })}
              className="liquid-glass-button mt-4 cursor-pointer rounded-2xl px-4 py-2 text-xs font-bold text-white"
            >
              Reload View
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
