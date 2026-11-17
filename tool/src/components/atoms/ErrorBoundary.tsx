import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface Props {
  children: ReactNode;
  fallbackTitle?: string;
  onReset?: () => void;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('[Studio UI ErrorBoundary Caught]:', error, errorInfo);
  }

  handleRetry = () => {
    this.setState({ hasError: false, error: null });
    if (this.props.onReset) {
      this.props.onReset();
    }
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex-1 flex flex-col items-center justify-center p-8 text-center min-h-[500px]">
          <div className="w-14 h-14 rounded-2xl bg-[#EF4444]/10 border border-[#EF4444]/30 flex items-center justify-center mb-4 text-[#EF4444]">
            <AlertTriangle className="w-7 h-7" />
          </div>
          <h2 className="text-lg font-bold text-white mb-2">
            {this.props.fallbackTitle || 'Ocorreu um erro ao carregar esta tela'}
          </h2>
          <p className="text-[13px] text-[#8E9BAE] max-w-md mb-6">
            Ocorreu uma falha inesperada na renderização deste módulo. Você pode
            tentar recarregar ou navegar para outra tela usando o menu lateral.
          </p>
          {this.state.error && (
            <div className="max-w-xl w-full p-3 mb-6 rounded-lg bg-[#0A0D14] border border-[#242E3D] text-left text-[11px] font-mono text-[#EF4444] overflow-x-auto">
              {this.state.error.message || String(this.state.error)}
            </div>
          )}
          <button
            onClick={this.handleRetry}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-[#FF7A00] hover:bg-[#E06C00] text-white text-[13px] font-semibold transition-colors cursor-pointer shadow-lg shadow-[#FF7A00]/20"
          >
            <RefreshCw className="w-4 h-4" />
            Recarregar componente
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
