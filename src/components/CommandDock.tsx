import { useState } from 'react';
import { Send } from 'lucide-react';
import { runCommand } from '../app/commands';
import { useUI } from '../store/ui';
import { MicButton } from './MicButton';

const EXAMPLES = [
  'Paalala bukas 3pm meeting with client',
  'Ano schedule ko bukas?',
  'Tuwing Lunes 7am, staff meeting',
  'Task: submit report bago Biyernes',
  'Kailan ako free this week?'
];

/** Typing always works, even when the mic is not available. */
export function CommandDock({ showMic = true }: { showMic?: boolean }) {
  const [text, setText] = useState('');
  const transcript = useUI((s) => s.transcript);
  const listening = useUI((s) => s.listening);
  const editTarget = useUI((s) => s.editTarget);
  const set = useUI((s) => s.set);
  const [hint] = useState(() => EXAMPLES[Math.floor(Math.random() * EXAMPLES.length)]);
  const submit = () => {
    if (!text.trim()) return;
    runCommand(text, 'typed');
    setText('');
  };
  return (
    <div className="w-full">
      {(listening || transcript) && (
        <p className="mb-2 rounded-xl bg-surface px-3 py-2 text-center text-[15px] shadow-card" aria-live="polite">
          {transcript ? `“${transcript}”` : 'Nakikinig… speak now'}
        </p>
      )}
      {editTarget && (
        <p className="mb-2 flex items-center justify-between rounded-xl bg-primary/10 px-3 py-1.5 text-[13px]">
          Editing by voice: say “Ilipat sa 4pm”, “Tapos na” or “Cancel”.
          <button className="font-medium text-primary underline" onClick={() => set({ editTarget: null })}>
            Stop
          </button>
        </p>
      )}
      <form
        className="flex items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        {showMic && <MicButton size="sm" />}
        <label className="sr-only" htmlFor="cmd">Type a command</label>
        <input
          id="cmd"
          className="field flex-1 rounded-pill bg-surface px-4 shadow-card"
          placeholder={`e.g. “${hint}”`}
          value={text}
          onChange={(e) => setText(e.target.value)}
          autoComplete="off"
          enterKeyHint="send"
        />
        <button type="submit" className="btn-primary !px-0" aria-label="Send" disabled={!text.trim()}>
          <Send size={18} />
        </button>
      </form>
    </div>
  );
}
