import { strict as assert } from 'node:assert';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import katex from 'katex';
import { CORE_FORMULA_MAP } from '../../data/curatedCatalog';
import { positionFor, resolvePosition } from '../../data/courses/curriculum';

// Only the test reads the other package. Answer keys must stay out of the web bundle.
const api = new URL('../../../../api/', import.meta.url);
test(
  'duel questions render and link to usable course cards for review',
  { skip: !existsSync(api) },
  () => {
    const bank = readFileSync(new URL('src/services/team/study_questions.csv', api), 'utf8')
      .trim()
      .split(/\r?\n/);
    const [header, ...rows] = bank;
    assert.equal(header, 'formula_id;level;stem;correct;wrong_1;wrong_2;wrong_3');
    assert.ok(rows.length > 0);
    for (const row of rows) {
      const [id, , stem, ...choices] = row.split(';');
      const formula = CORE_FORMULA_MAP[id];
      assert.ok(formula, id);
      const position = positionFor(formula.topicId, id);
      const lesson = resolvePosition(position);
      assert.equal(position?.formulaId, id, stem);
      assert.ok(
        lesson?.course.formulas.some((card) => card.id === id),
        stem,
      );
      assert.equal(choices.length, 4, stem);
      const segments = stem.split('$');
      assert.equal(segments.length % 2, 1, stem);
      const math = [...choices, ...segments.filter((_, i) => i % 2 === 1)];
      for (const latex of math) {
        assert.ok(latex.trim(), stem);
        assert.doesNotThrow(
          () => katex.renderToString(latex, { throwOnError: true, strict: 'error' }),
          stem,
        );
      }
    }
  },
);
