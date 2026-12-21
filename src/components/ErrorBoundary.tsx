import { Component, type ErrorInfo, type ReactNode } from 'react';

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
    return {
      hasError: true,
      message: error.message || 'একটি অপ্রত্যাশিত ত্রুটি ঘটেছে।',
    };
  }

  public componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('App error boundary caught:', error, info);
  }

  public render() {
    if (this.state.hasError) {
      let friendlyText = 'দুঃখিত, এই মুহূর্তে পেজটি লোড করা যাচ্ছে না। অনুগ্রহ করে পেজটি রিলোড করুন।';
      if (this.state.message.includes('Missing or insufficient permissions')) {
        friendlyText = 'অনুমতিজনিত ত্রুটি হয়েছে। সঠিক অ্যাকাউন্ট দিয়ে লগইন করে আবার চেষ্টা করুন।';
      }
      return (
        <div className="flex min-h-screen items-center justify-center p-6">
          <div className="glass-panel w-full max-w-md rounded-3xl p-8 text-center">
            <h1 className="text-xl font-semibold text-[#3F272B]">কিছু একটা সমস্যা হয়েছে</h1>
            <p className="mt-3 text-sm leading-relaxed text-[#6F4E53]">{friendlyText}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="btn-primary mt-6 min-h-[44px] w-full rounded-xl text-sm font-medium cursor-pointer"
            >
              পেজ রিলোড করুন
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
