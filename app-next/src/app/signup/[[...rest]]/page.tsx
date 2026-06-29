import { SignUp } from '@clerk/nextjs';
import { ShieldCheck } from 'lucide-react';


export default function SignupPage() {
  return (
    <div className="min-h-screen bg-canvas-soft flex items-center justify-center p-md relative overflow-hidden">
      <div className="absolute top-[-20%] right-[-10%] w-[500px] h-[400px] mesh-gradient-backdrop opacity-20 rounded-full pointer-events-none" />
      <div className="absolute bottom-[-20%] left-[-10%] w-[500px] h-[400px] mesh-gradient-backdrop opacity-20 rounded-full pointer-events-none" />

      <div className="bg-canvas border border-hairline w-full max-w-md p-xl rounded-lg shadow-large flex flex-col gap-lg relative z-10">
        <div className="flex flex-col gap-xxs items-center text-center">
          <div className="w-10 h-10 bg-primary rounded-md flex items-center justify-center text-on-primary font-bold text-lg mb-xxs">S</div>
          <h2 className="font-display-sm text-ink font-semibold">Create your SiteGPT account</h2>
          <p className="font-body-sm text-body">Start with a free plan — no credit card required.</p>
        </div>

        <SignUp
          appearance={{
            elements: {
              rootBox: 'w-full',
              cardBox: 'w-full shadow-none border-0',
              card: 'shadow-none p-0',
              headerTitle: 'hidden',
              headerSubtitle: 'hidden',
              socialButtonsBlockButton: 'border border-hairline rounded-sm hover:bg-canvas-soft transition-colors font-body-sm-strong',
              formButtonPrimary: 'bg-primary text-on-primary font-body-sm-strong rounded-pill hover:opacity-90 transition-opacity',
              footerAction: 'hidden',
              dividerLine: 'bg-hairline',
              dividerText: 'text-mute font-caption',
              formFieldInput: 'w-full h-10 px-sm border border-hairline rounded-sm bg-canvas text-ink font-body-sm focus:outline-none',
              formFieldLabel: 'font-caption-mono text-body text-[10px] uppercase',
            },
          }}
        />

        <p className="font-body-sm text-body text-center">
          Already have an account?{' '}
          <a href="/login" className="text-link hover:text-link-deep underline">Sign in</a>
        </p>

        <div className="border-t border-hairline pt-md flex items-center justify-center gap-xxs font-caption text-mute text-center">
          <ShieldCheck className="w-3.5 h-3.5 text-link" />
          Free plan includes 100 knowledge chunks. No credit card required.
        </div>
      </div>
    </div>
  );
}
