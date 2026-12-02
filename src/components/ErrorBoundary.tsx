import React from 'react';

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, errorMessage: error.message || 'Erreur applicative inattendue' };
  }

  render() {
    if (this.state.hasError) {
      let parsedMsg = this.state.errorMessage;
      try {
        const json = JSON.parse(this.state.errorMessage) as { error?: string; path?: string };
        if (json?.error) {
          parsedMsg = `${json.error}${json.path ? ` (${json.path})` : ''}`;
        }
      } catch {
        // plain error text
      }

      return (
        <div className="min-h-screen flex items-center justify-center bg-[#101114] text-[#F5F5F5] p-6">
          <div className="max-w-lg w-full bg-[#191B20] border border-[#30323A] rounded-lg p-6 space-y-4">
            <h1 className="text-xl font-semibold text-[#F5F5F5]">Incident technique intercepté</h1>
            <p className="text-sm text-[#9297A1] break-words">{parsedMsg}</p>
            <button
              onClick={() => window.location.reload()}
              className="px-4 py-2 bg-[#D92332] hover:bg-[#B91F2C] text-white text-sm font-medium rounded-md transition-colors"
            >
              Recharger l’application
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
