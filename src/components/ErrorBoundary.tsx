import React from 'react';
import { RotateCcw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: '',
    };
  }

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    const message =
      error instanceof Error
        ? error.message
        : 'Error inesperado en tiempo de ejecución';
    return {
      hasError: true,
      errorMessage: message,
    };
  }

  componentDidCatch(error: unknown, errorInfo: React.ErrorInfo): void {
    console.error('[CFOP Master ErrorBoundary]', error, errorInfo);
  }

  handleReset = (): void => {
    this.setState({ hasError: false, errorMessage: '' });
    window.location.reload();
  };

  render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-canvas p-6 text-ink-primary">
          <div className="w-full max-w-md rounded-lg border border-default bg-surface p-5 shadow-rim">
            <div className="flex items-center justify-between border-b border-subtle pb-3">
              <h1 className="text-sm font-semibold tracking-[-0.02em] text-ink-primary">
                Excepción de ejecución
              </h1>
              <span className="font-mono text-xs tabular-nums text-status-danger">
                ERR_RUNTIME
              </span>
            </div>

            <pre className="mt-3 overflow-x-auto rounded-md border border-subtle bg-elevated p-3 font-mono text-xs text-status-danger">
              {this.state.errorMessage}
            </pre>

            <button
              type="button"
              onClick={this.handleReset}
              className="mt-4 inline-flex h-10 w-full items-center justify-center gap-2 rounded-md bg-cta px-4 text-xs font-semibold text-cta-ink transition-colors duration-150 ease-expo-out hover:bg-cta-hover"
            >
              <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>Reiniciar interfaz</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
