import React from 'react';
import {
  forceFreshAppReload,
  isDynamicImportError,
  tryRecoverStaleChunkReload,
} from '../lazyWithRetry';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
  isChunkError: boolean;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '', isChunkError: false };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    const isChunk = isDynamicImportError(error);
    return {
      hasError: true,
      errorMessage: error?.message || 'Lỗi không xác định khi hiển thị ứng dụng.',
      isChunkError: isChunk,
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('Chess Legacy runtime error:', error, info);
    if (isDynamicImportError(error)) {
      tryRecoverStaleChunkReload();
    }
  }

  private handleReload = () => {
    if (this.state.isChunkError) {
      forceFreshAppReload();
      return;
    }
    window.location.reload();
  };

  private handleResetAndReload = () => {
    try {
      window.localStorage.removeItem('chess-legacy-board-theme');
      window.localStorage.removeItem('chess-legacy-piece-set');
    } catch {
      // ignore storage errors
    }
    forceFreshAppReload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#161412] text-[#f3efe9] flex items-center justify-center p-6">
          <div className="w-full max-w-md rounded-2xl bg-[#1f1b17] border border-white/[0.12] p-6 shadow-2xl text-center space-y-4">
            <h1 className="text-xl font-semibold text-[#f6f2eb]">
              {this.state.isChunkError
                ? 'Phiên bản mới đã sẵn sàng'
                : 'Ứng dụng gặp sự cố hiển thị'}
            </h1>
            <p className="text-sm text-[#b7afa4] leading-relaxed">
              {this.state.isChunkError
                ? 'Trình duyệt đang giữ bộ nhớ đệm của bản cũ nên chưa tải được mô-đun mới. Hãy tải lại trang để cập nhật phiên bản mới nhất.'
                : 'Đã xảy ra lỗi khi tải giao diện. Bạn có thể tải lại trang hoặc đặt lại giao diện bàn cờ mặc định.'}
            </p>
            <div className="rounded-xl bg-[#141210] border border-white/[0.08] p-3 text-left text-xs font-mono text-[#f08b7d] break-words">
              {this.state.errorMessage}
            </div>
            <div className="flex flex-col sm:flex-row gap-2 justify-center pt-1">
              <button
                type="button"
                onClick={this.handleReload}
                className="px-4 py-2.5 rounded-xl bg-[#d4a853] hover:bg-[#e0b868] text-[#141210] text-sm font-semibold cursor-pointer"
              >
                {this.state.isChunkError ? 'Cập nhật & tải lại' : 'Tải lại trang'}
              </button>
              <button
                type="button"
                onClick={this.handleResetAndReload}
                className="px-4 py-2.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.12] text-[#f3efe9] text-sm font-medium cursor-pointer"
              >
                Đặt lại bàn cờ mặc định
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
