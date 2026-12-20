import { FitFormula } from '../FitFormula';
import { MathFormula } from '../MathFormula';

/** Only the server's own maths prompts contain $…$ expressions. Other text remains plain React text. */
export function BattleMath({ text }: { text: string }) {
  if (!text.includes('$')) return <>{text}</>;
  const parts = text.split('$');
  if (parts.length === 3 && !parts[0] && !parts[2])
    return <FitFormula latex={parts[1]} displayMode />;
  return (
    <>
      {parts.map((part, index) =>
        index % 2 === 0 ? part : <MathFormula key={index} latex={part} />,
      )}
    </>
  );
}
