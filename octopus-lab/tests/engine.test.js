const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../engine.js');

test('every lesson can be completed on every map', () => {
  for (const lesson of E.lessons) {
    lesson.maps.forEach((map, i) => {
      assert.ok(E.validMap(map), lesson.id);
      const result = E.check(lesson, lesson.solution(), i);
      assert.equal(result.success, true, `${lesson.id}, map ${i + 1}: ${result.message}`);
    });
    assert.equal(E.check(lesson, lesson.starter()).success, false, lesson.id);
  }
});

test('text programs preserve block behavior', () => {
  for (const lesson of E.lessons) {
    const text = E.toText(lesson.solution());
    const parsed = E.parseText(text);
    assert.equal(E.toText(parsed), text);
    assert.ok(E.validProgram(parsed));
  }
});

test('invalid programs and collisions report errors', () => {
  const map = E.lessons[0].maps[0];
  assert.throws(() => E.parseText('repeat 3\nmove right'), /end/);
  assert.throws(() => E.parseText('swim right'), /Line 1/);
  assert.match(E.simulate(E.parseText('move left'), map).error.message, /edge/);
  assert.match(E.check(E.lessons[3], E.lessons[3].starter()).message, /diver/);
  assert.match(E.simulate(E.parseText('repeat until crab\nmove up\nmove down\nend'), map).error.message, /too long|never reached/);
});
