import { DIFFICULTIES, type Difficulty } from '../types';

const LABEL: Record<Difficulty, string> = { easy: 'Easy', normal: 'Normal', hard: 'Hard' };

export const DifficultyPicker = ({ value, onChange, name }: { value: Difficulty; onChange: (d: Difficulty) => void; name: string }) => (
  <fieldset className="segmented">
    <legend className="sr-only">Difficulty</legend>
    {DIFFICULTIES.map((d) => (
      <label key={d}>
        <input type="radio" name={name} value={d} checked={value === d} onChange={() => onChange(d)} />
        <span>{LABEL[d]}</span>
      </label>
    ))}
  </fieldset>
);
