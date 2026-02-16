'use client';

import React, { Component, ReactNode } from 'react';
import { AlertTriangle } from 'lucide-react';

interface Props {
  children: ReactNode;
  orderId?: string;
}

interface State {
  hasError: boolean;
  error?: Error;
}

export class KdsErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('[KDS Error]', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-4">
          <div className="flex items-center gap-2 text-red-400">
            <AlertTriangle className="w-5 h-5" />
            <span className="font-medium">Order Display Error</span>
          </div>
          {this.props.orderId && (
            <p className="text-sm text-red-300 mt-1">Order: {this.props.orderId}</p>
          )}
        </div>
      );
    }

    return this.props.children;
  }
}
