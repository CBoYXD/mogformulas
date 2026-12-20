import test from 'node:test';
import assert from 'node:assert/strict';
import { renderToStaticMarkup } from 'react-dom/server';
import { PhysicsLab, type PhysicsDiagram } from '../../../components/courses/PhysicsLab';

test('render: each physics lesson starts with the matching measured quantity, sign and units', () => {
  const samples: [PhysicsDiagram, string, string, string][] = [
    ['ruler', '', 'Ціна поділки', '2'],
    ['motion', '', 'Переміщення', '24 м'],
    ['force', '', 'Прискорення', '2 м/с²'],
    ['charge', 'gravity', 'Притягання', '25%'],
    ['charge', 'charge', 'Відштовхування', '25%'],
    ['lever', '', 'Справа', '8 Н·м'],
    ['energy', '', 'E', '100 Дж'],
    ['wave', '', 'Період', '0,5 с'],
    ['gas', '', 'pV', '200 Дж'],
    ['heat', '', 'Теплота', '126 кДж'],
    ['circuit', '', 'Потужність', '24 Вт'],
    ['resistance', '', 'Опір', '11 Ом'],
    ['flux', 'magnetic-force', 'sin α', '0,707'],
    ['flux', 'induction', 'cos α', '0,707'],
    ['lens', '', 'Зображення', '15 см'],
    ['decay', '', 'Залишилося', '32'],
  ];
  for (const [type, lessonId, label, value] of samples) {
    const html = renderToStaticMarkup(<PhysicsLab type={type} lessonId={lessonId} />);
    assert.match(html, new RegExp('<dt>' + label + '</dt><dd[^>]*>' + value + '</dd>'), type);
    assert.match(html, /type="range"/);
    assert.doesNotMatch(html, /NaN|Infinity|undefined/);
  }
});
