import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

interface Props {
  children: React.ReactNode;
  resetKey?: string;
}

export class ErrorBoundary extends React.Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error?.message || String(error) };
  }

  componentDidUpdate(prevProps: Props): void {
    if (prevProps.resetKey !== this.props.resetKey && this.state.hasError) {
      this.setState({ hasError: false, message: '' });
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="h-full flex items-center justify-center p-8">
          <div className="glass-card rounded-2xl p-6 max-w-lg w-full text-center space-y-4 border-[#F43F5E]/30">
            <AlertTriangle className="w-10 h-10 text-[#F43F5E] mx-auto" />
            <h2 className="text-lg font-bold text-white">خطای غیرمنتظره در نمایش صفحه</h2>
            <p className="text-xs font-mono-num text-zinc-400 break-words bg-black/30 p-3 rounded-xl">
              {this.state.message}
            </p>
            <button
              onClick={() => this.setState({ hasError: false, message: '' })}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#0A66C2] hover:bg-[#004182] text-white text-sm font-semibold transition cursor-pointer keep-white"
            >
              <RotateCcw className="w-4 h-4" />
              تلاش مجدد
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
