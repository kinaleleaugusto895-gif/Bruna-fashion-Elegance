import React, { Component, ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    message: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message };
  }

  public componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('Erro capturado na aplicação:', error, info);
  }

  public render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#080706] text-[#F5EFE6] flex items-center justify-center p-6">
          <div className="max-w-md w-full border border-[#D4AF6A]/30 bg-[#120F0C] p-8 text-center">
            <h1 className="font-display text-3xl text-[#E7CB8F] mb-3">
              Algo inesperado aconteceu
            </h1>
            <p className="text-sm text-[#C8BDA9] mb-6 leading-relaxed">
              Pedimos desculpa pelo incómodo. Atualize a página para continuar a navegar na
              Boutique Bruna Fashion.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="gold-btn-gradient px-6 py-2.5 text-sm font-semibold rounded-sm cursor-pointer transition-opacity hover:opacity-90"
            >
              Recarregar página
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
