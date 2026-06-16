'use client';

import { Component, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface ErrorBoundaryProps {
  children: ReactNode;
  /** Optional label for the error message. */
  label?: string;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

export default class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('[ErrorBoundary]', this.props.label ?? 'component', error, info);
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex flex-col items-center justify-center gap-3 p-8 text-center bg-tracker-card/80 border border-rose-500/20 rounded-lg">
          <AlertTriangle className="h-8 w-8 text-rose-400" />
          <div>
            <div className="text-sm font-semibold text-rose-300">
              {this.props.label ? `Ошибка: ${this.props.label}` : 'Что-то пошло не так'}
            </div>
            <div className="text-xs text-gray-400 mt-1 max-w-md">
              {this.state.error?.message ?? 'Не удалось отобразить этот блок.'}
            </div>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={this.handleReset}
            className="border-rose-500/40 text-rose-300 hover:bg-rose-500/10"
          >
            <RotateCcw className="h-3.5 w-3.5 mr-1.5" />
            Повторить
          </Button>
        </div>
      );
    }
    return this.props.children;
  }
}
