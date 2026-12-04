import { ChatInterface } from './components/ChatInterface';
import { MatchmakingForm } from './components/MatchmakingForm';
import { MobilePreferencesDialog } from './components/MobilePreferencesDialog';
import { StarlitPlaceholder } from './components/StarlitPlaceholder';
import { useChatStore } from './store/useChatStore';

export function App() {
  const channel_id = useChatStore((state) => state.channel_id);

  return (
    <div className="relative flex h-dvh w-screen overflow-hidden bg-[#0b0c0e] text-zinc-100">
      {/* Desktop split-screen sidebar */}
      <aside className="hidden md:flex md:w-[340px] md:shrink-0 md:flex-col md:border-r md:border-white/[0.08] md:bg-[#111215] lg:w-[380px]">
        <MatchmakingForm />
      </aside>

      {/* Main chat / starlit area */}
      <main className="flex min-w-0 flex-1 flex-col bg-[#0b0c0e]">
        {channel_id ? <ChatInterface /> : <StarlitPlaceholder />}
      </main>

      <MobilePreferencesDialog />
    </div>
  );
}

export default App;
