import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { Button } from './ui';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = { hasError: false, message: '' };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'Unexpected UI error.' };
  }

  public componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('VaaniFlow UI ErrorBoundary caught error:', error.name, info.componentStack);
  }

  private handleReset = (): void => {
    this.setState({ hasError: false, message: '' });
  };

  public render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="flex h-full items-center justify-center bg-vf-bg p-6 text-vf-text-primary">
          <div className="w-full max-w-md rounded-[10px] border border-vf-border bg-vf-surface p-6">
            <div className="mb-3 flex items-center gap-2.5 text-vf-warning">
              <AlertTriangle className="h-5 w-5 shrink-0" aria-hidden="true" />
              <h2 className="font-display text-[15px] font-semibold text-vf-text-primary">
                Something went wrong
              </h2>
            </div>
            <p className="mb-5 text-[13px] leading-[1.5] text-vf-text-secondary">
              {this.state.message}
            </p>
            <Button
              variant="primary"
              icon={<RefreshCw className="h-3.5 w-3.5" />}
              onClick={this.handleReset}
            >
              Try again
            </Button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
