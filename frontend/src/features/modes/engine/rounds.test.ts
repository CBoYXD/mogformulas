import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createBombHardware,
  createInitialTower,
  createTreasureWave,
  evaluateReactorStabilize,
  evaluateSapperSwitches,
  evaluateSapperWireCut,
  evaluateTerminalPuzzle,
  evaluateTowerDrop,
  generateAlchemistReactor,
  generateBureauBoardChallenge,
  generateSapperChallenge,
  generateTerminalPuzzle,
  scoreTreasureCatch,
  type WireColor,
  resolveCorrectWireIndex,
} from '../../../engine/modeActions';

test('session seed fixes both sapper modules, including bonuses and the cost of an error', () => {
  const bomb = createBombHardware(60);
  const wires = generateSapperChallenge(bomb, 0, 60);
  assert.equal(wires.kind, 'wires');
  assert.deepEqual(
    wires.wires.map((w) => w.color),
    ['red', 'blue', 'emerald', 'emerald'],
  );
  assert.equal(wires.correctWireIndex, 1);
  const hit = evaluateSapperWireCut(wires, 1);
  const miss = evaluateSapperWireCut(wires, 0);
  assert.deepEqual(
    [hit.bonusPoints, hit.timeDeltaSec, miss.timeDeltaSec, miss.strikeAdded],
    [160, 8, -10, true],
  );
  const switches = generateSapperChallenge(bomb, 1, 60);
  assert.equal(switches.kind, 'switches');
  assert.equal(switches.targetVoltage, 13);
  assert.equal(evaluateSapperSwitches(switches, [true, true, false, true]).bonusPoints, 175);
  assert.equal(evaluateSapperSwitches(switches, [true, true, true, false]).timeDeltaSec, -8);
});

test('the terminal accepts case and whitespace changes only, and the clue points to the seeded node', () => {
  const puzzle = generateTerminalPuzzle(3, 7);
  assert.equal(puzzle.kind, 'process_kill');
  assert.equal(evaluateTerminalPuzzle(puzzle, '  KILL   3152 ').integrityDrop, 25);
  assert.equal(evaluateTerminalPuzzle(puzzle, 'kill 3152 0').integrityDrop, 0);
  const board = generateBureauBoardChallenge(3, 7);
  assert.equal(board.correctNodeId, 'n2');
  assert.match(board.nodes.find((n) => n.id === board.correctNodeId)!.label, /0,5 А/);
});

test('the old tutorial uses inclusive reactor and tower boundaries, and its own combo rules', () => {
  const initial = createInitialTower()[0];
  assert.equal(evaluateTowerDrop(initial, 28.5, 50).perfect, true);
  assert.equal(evaluateTowerDrop(initial, 28.51, 50).perfect, false);
  assert.equal(evaluateTowerDrop(initial, 68, 50).newFloor?.width, 16);
  assert.equal(evaluateTowerDrop(initial, 68.01, 50).newFloor, null);
  const reactor = generateAlchemistReactor(3, 7);
  for (const [pressure, expected] of [
    [45, 0],
    [46, 165],
    [72, 165],
    [73, 0],
  ])
    assert.equal(evaluateReactorStabilize(pressure, reactor).bonusPoints, expected);
  const [coin] = createTreasureWave(7, 3, 2);
  assert.equal(coin.kind, 'coin');
  assert.deepEqual(
    [0, 1, 2, 3, 4, 5].map((n) => scoreTreasureCatch(coin, n).deltaPoints),
    [40, 40, 50, 50, 60, 60],
  );
});

test('the virtual wire panel applies its displayed priority when several clue colours coincide', () => {
  const choose = (lastDigitEven: boolean, colors: WireColor[]) =>
    resolveCorrectWireIndex(
      colors.map((color, id) => ({ color, id, hex: '', labelUk: color, cut: false })),
      { ...createBombHardware(17), lastDigitEven },
    ).index;
  assert.equal(choose(false, ['blue', 'red', 'red', 'white']), 2);
  assert.equal(choose(true, ['blue', 'red', 'red', 'yellow']), 0);
  assert.equal(choose(true, ['yellow', 'blue', 'yellow', 'blue']), 0);
  assert.equal(choose(false, ['yellow', 'white', 'yellow', 'emerald']), 1);
  assert.equal(choose(false, ['red', 'yellow', 'yellow', 'white']), 3);
});
