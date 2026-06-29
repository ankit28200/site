import { SignIn } from '@clerk/nextjs';
import { ShieldCheck } from 'lucide-react';

export default function LoginPage() {
  return (
    <div className="min-h-screen bg-canvas-soft flex items-center justify-center p-md relative overflow-hidden">
      <div className="absolute top-[-20%] right-[-10%] w-[500px] h-[400px] mesh-gradient-backdrop opacity-20 rounded-full pointer-events-none" />
      <div className="absolute bottom-[-20%] left-[-10%] w-[500px] h-[400px] mesh-gradient-backdrop opacity-20 rounded-full pointer-events-none" />

      <div className="bg-canvas border border-hairline w-full max-w-md p-xl rounded-lg shadow-large flex flex-col gap-lg relative z-10">
        <div className="flex flex-col gap-xxs items-center text-center">
          <div className="w-10 h-10 bg-primary rounded-md flex items-center justify-center text-on-primary font-bold text-lg mb-xxs">S</div>
          <h2 className="font-display-sm text-ink font-semibold">Sign in to SiteGPT Dashboard</h2>
          <p className="font-body-sm text-body">Manage visibility scanner embeds and agent distribution workspaces</p>
        </div>

        <SignIn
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
              identityPreviewEditButton: 'text-link',
            },
          }}
        />

        <div className="border-t border-hairline pt-md flex items-center justify-center gap-xxs font-caption text-mute text-center">
          <ShieldCheck className="w-3.5 h-3.5 text-link" />
          Enterprise-grade security. Powered by Clerk.
        </div>
      </div>
    </div>
  );
}
