import { useNavigate } from 'react-router-dom';
import TestLayout from '@/components/TestLayout';

const stats = [
  { label: 'Reaction time', value: '--' },
  { label: 'Accuracy', value: '--' },
  { label: 'Consistency', value: '--' },
];

const keys = ['Shift', 'Space', 'E', 'Q', 'F', 'G', 'X'];

export default function KeybindTest() {
  const navigate = useNavigate();

  return (
    <TestLayout step={3} onContinue={() => navigate('/results')}>
      <div className="flex w-full max-w-xl flex-col items-center">
        {/* Instruction */}
        <p className="mb-6 text-center text-sm text-text-secondary sm:text-base">
          React to the prompted key as fast as you can.
        </p>

        {/* Reaction timer placeholder */}
        <p
          className="mb-4 font-heading text-3xl font-bold tracking-widest text-white"
          style={{ fontVariantNumeric: 'tabular-nums' }}
        >
          -- ms
        </p>

        {/* Start test button */}
        <button
          type="button"
          className="mb-6 rounded-xl border border-primary px-6 py-2.5 text-sm font-semibold text-primary transition-all duration-200 hover:bg-primary/10 hover:shadow-primary-glow active:scale-[0.98]"
        >
          Start test
        </button>

        {/* Prompt panel */}
        <div className="flex aspect-square w-full max-w-md items-center justify-center rounded-2xl border border-primary bg-surface">
          <p className="font-heading text-4xl font-bold tracking-widest text-white sm:text-5xl">
            Press E
          </p>
        </div>

        {/* Keycaps */}
        <div className="mt-6 flex gap-3">
          {keys.map((key) => (
            <div
              key={key}
              className="flex h-12 w-12 items-center justify-center rounded-lg border border-border bg-surface font-heading text-sm font-semibold text-white"
            >
              {key}
            </div>
          ))}
        </div>

        {/* Stat placeholders */}
        <div className="mt-6 grid w-full max-w-md grid-cols-3 gap-3">
          {stats.map((stat) => (
            <div
              key={stat.label}
              className="rounded-xl border border-border bg-surface px-3 py-3 text-center"
            >
              <p className="text-xs text-text-secondary">{stat.label}</p>
              <p className="mt-1 font-heading text-lg font-semibold text-white">
                {stat.value}
              </p>
            </div>
          ))}
        </div>
      </div>
    </TestLayout>
  );
}
