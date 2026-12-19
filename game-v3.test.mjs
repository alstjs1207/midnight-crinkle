import assert from 'node:assert/strict';
import test from 'node:test';
import {Game, COMBO_SECONDS, FEVER_SECONDS, ROUND_SECONDS} from './game-core.mjs';
import {HIDE_DISTANCE} from './cheese-cues.mjs';

function round() {
 const events = [];
 const game = new Game({version: 3, random: () => .3, onEvent: event => events.push(event)});
 game.start();
 return {game, events};
}
function advance(game, seconds) {
 for (let remaining = seconds; remaining > 1e-8;) {
  const dt = Math.min(.01, remaining);
  game.update(dt);
  remaining -= dt;
 }
}
function tap(game, duration = .06) {
 assert.equal(game.hold(), true);
 advance(game, duration);
 game.release();
 advance(game, .025);
}
function finishSleepingBag(game) {
 assert.equal(game.cues.kind, 'sleep');
 for (let i = 0; i < 7; i++) tap(game);
 advance(game, 1.06);
}

test('short taps score once, cancelled taps do not score, and holds score at .2-second intervals', () => {
 const {game, events} = round();
 assert.equal(game.left, ROUND_SECONDS);
 tap(game);
 assert.equal(game.score, 1);
 assert.equal(game.tear, .15);
 game.hold();
 game.release(false);
 assert.equal(game.score, 1);

 game.cues.begin('paw', 1);
 game.hold();
 advance(game, .19);
 assert.equal(game.score, 1);
 advance(game, .01);
 assert.equal(game.score, 2);
 advance(game, .42);
 game.release();
 assert.equal(game.score, 4);
 assert.deepEqual(events.filter(e => e.type === 'score').map(e => e.amount), [1, 1, 1, 1]);
 assert.equal(game.points, 0);
});

test('the fourth bag earns double, expiry clears progress toward the next combo', () => {
 const {game, events} = round();
 for (let i = 0; i < 3; i++) finishSleepingBag(game);
 assert.equal(game.points, 3);
 assert.equal(game.score, 21);
 assert.equal(game.streak, 3);
 assert.equal(game.bagCombo, 1);
 assert.equal(game.bestCombo, 1);
 tap(game);
 assert.equal(game.score, 23);
 assert.equal(game.bestCombo, 1);
 assert.equal(events.filter(e => e.type === 'combo').length, 1);
 // Keep the visible pose fixed so all elapsed time is eligible for combo decay.
 game.cues.window = 60;
 advance(game, 4.96);
 assert.equal(game.bagCombo, 1);
 advance(game, .02);
 assert.equal(game.bagCombo, 0);
 assert.equal(game.streak, 0);
 assert.equal(game.bestCombo, 1);
 tap(game);
 assert.equal(game.score, 24);
});

test('tap and hold awards step up at combo 10, 30 and 60 and cap at five', () => {
 for (const [count, points] of [[0,1], [1,2], [9,2], [10,3], [29,3], [30,4], [59,4], [60,5], [95,5]]) {
  const {game, events} = round();
  game.bagCombo = count;
  tap(game);
  game.cues.begin('paw', 1);
  assert.equal(game.hold(), true);
  advance(game, .21);
  game.release();
  assert.equal(game.score, points * 2, 'combo ' + count);
  assert.deepEqual(events.filter(event => event.type === 'score').map(event => event.amount), [points, points]);
 }
});

test('waiting, manual pause and hiding preserve combo time and progress', () => {
 const {game, events} = round();
 tap(game);
 const {tear, score, comboLeft} = game;
 game.cues.begin('ear', 1);
 const left = game.left;
 advance(game, .5);
 assert.equal(game.comboLeft, comboLeft);
 assert.ok(game.left < left);
 game.pause();
 const pausedTime = game.left;
 advance(game, 2);
 assert.equal(game.left, pausedTime);
 game.resume();
 game.cues.begin('turn', 30);
 assert.equal(game.cues.firstTurn, true);
 assert.equal(game.hold(), true);
 game.cues.drag(game, -game.cues.direction*HIDE_DISTANCE, 0);
 game.release();
 advance(game, .48);
 assert.equal(game.tear, tear);
 assert.equal(game.score, score);
 assert.equal(game.comboLeft, comboLeft);
 assert.equal(game.cues.kind, 'sleep');
 assert.ok(events.some(e => e.type === 'hide'));
 game.cues.begin('turn', 30);
 assert.equal(game.cues.firstTurn, false);
 assert.equal(game.cues.window, 1.05);
});

test('warning transitions give time to release before charging a life', () => {
 for (const warning of ['ear', 'eye']) {
  const {game} = round();
  tap(game);
  const priorCombo = game.comboLeft;
  game.cues.begin(warning, 1);
  tap(game); // A tap already in flight lands while the warning appears.
  assert.equal(game.lives, 3);
  assert.equal(game.score, 1);
  assert.equal(game.comboLeft, priorCombo);

  advance(game, game.cues.readTime - game.cues.age - .03);
  assert.equal(game.hold(), true);
  advance(game, .06); // Continuing past the reading window is still a mistake.
  assert.equal(game.lives, 2);
  assert.equal(game.score, 1);
  assert.equal(game.comboLeft, 0);
 }
});

test('one short tap while the cat stretches is free; a second rapid tap costs one life', () => {
 const {game} = round();
 game.cues.begin('paw', 1);
 tap(game); // Taps during the pose transition are ignored for the repeat check.
 advance(game, game.cues.readTime - game.cues.age + .01);
 tap(game);
 assert.equal(game.lives, 3);
 assert.equal(game.score, 0);
 tap(game);
 assert.equal(game.lives, 2);
 assert.equal(game.score, 0);
});

test('switching to a hold clears the pending short tap', () => {
 const {game} = round();
 game.cues.begin('paw', 1);
 advance(game, game.cues.readTime + .01);
 tap(game);
 assert.equal(game.hold(), true);
 advance(game, .21);
 game.release();
 tap(game);
 assert.equal(game.score, 1);
 assert.equal(game.lives, 3);
});

test('a just-too-long tap released during the pose transition does not cost a life', () => {
 const {game} = round();
 tap(game, .36);
 assert.equal(game.lives, 3);
 assert.equal(game.score, 0);
 tap(game);
 assert.equal(game.lives, 3);
 assert.equal(game.score, 1);
});

test('three wrong gestures end the game with the earned score and no extra life loss', () => {
 const {game, events} = round();
 tap(game);
 game.cues.begin('paw', 1);
 advance(game, game.cues.readTime+.01);
 tap(game);
 tap(game);
 assert.equal(game.lives, 2);
 assert.equal(game.score, 1);
 assert.equal(game.comboLeft, 0);
 assert.equal(game.hold(), false);
 advance(game, .75);
 game.cues.begin('eye', 1);
 game.hold();
 advance(game, .64);
 game.release();
 assert.equal(game.lives, 1);
 assert.equal(game.state, 'play');
 advance(game, .75);
 game.cues.begin('sleep', 1);
 game.hold();
 advance(game, 1);
 assert.equal(game.lives, 0);
 assert.equal(game.state, 'result');
 assert.equal(game.lastReason, 'caught');
 assert.equal(game.canRevive, false);
 assert.equal(game.score, 1);
 assert.equal(events.filter(e => e.type === 'miss').length, 2);
 assert.equal(events.filter(e => e.type === 'caught').length, 1);
});

test('a wrong-way drag or missing the hide window consumes one life each', () => {
 const {game} = round();
 game.cues.begin('turn', 30);
 game.hold();
 game.cues.drag(game, game.cues.direction*HIDE_DISTANCE, 0);
 game.release();
 assert.equal(game.lives, 3);
 advance(game, game.cues.readTime+.01);
 game.hold();
 game.cues.drag(game, game.cues.direction*HIDE_DISTANCE, 0);
 game.release();
 assert.equal(game.lives, 2);
 advance(game, .75);
 game.cues.begin('turn', 30);
 advance(game, game.cues.readTime+game.cues.window+.01);
 assert.equal(game.lives, 1);
 assert.equal(game.state, 'play');
});

test('7 bags start fever, which freezes both timers and awards time only', () => {
 const {game} = round();
 for (let i = 0; i < 7; i++) finishSleepingBag(game);
 assert.equal(game.state, 'fever');
 assert.equal(game.points, 7);
 const score = game.score;
 const left = game.left;
 const combo = game.comboLeft;
 advance(game, .3);
 assert.ok(game.feverLeft < FEVER_SECONDS);
 // Use the same hit detection as pressing Space in the live game.
 const cut = () => {
  let count = 0;
  while (game.keyboardSlice()) count++;
  return count;
 };
 let slices = cut();
 while (game.state === 'fever') {
  advance(game, .06);
  if (game.state === 'fever') slices += cut();
 }
 assert.ok(slices >= 2);
 assert.equal(game.score, score);
 assert.equal(game.comboLeft, combo);
 assert.equal(game.left, left+Math.min(5,Math.floor(game.churu/2)));
 advance(game, 1.3);
 assert.equal(game.state, 'play');
 assert.ok(game.bagCombo > 0);
 assert.equal(COMBO_SECONDS, 5);
});

test('timer expiration and restart reset score, hearts and combo', () => {
 const {game} = round();
 tap(game);
 game.left = .04;
 advance(game, .05);
 assert.equal(game.state, 'result');
 assert.equal(game.lastReason, 'timeout');
 assert.equal(game.score, 1);
 assert.equal(game.left, 0);
 assert.equal(game.canRevive, false);
 game.start();
 assert.equal(game.lives, 3);
 assert.equal(game.score, 0);
 assert.equal(game.points, 0);
 assert.equal(game.bagCombo, 0);
 assert.equal(game.bestCombo, 0);
});

test('the v3 practice follows sleep, stretch, release and hide without leaking round score', () => {
 const {game} = round();
 game.practice();
 assert.equal(game.cues.kind, 'sleep');
 for (let i = 0; i < 7; i++) tap(game);
 assert.equal(game.state, 'lessonPassed');
 advance(game, .41);
 assert.equal(game.cues.kind, 'paw');
 game.hold();
 advance(game, .76);
 assert.equal(game.cues.kind, 'eye');
 game.release();
 assert.equal(game.cues.eyeSettled, true);
 game.hold();
 advance(game, .7);
 assert.equal(game.state, 'lessonPassed');
 advance(game, .41);
 assert.equal(game.cues.kind, 'turn');
 game.hold();
 game.cues.drag(game, -game.cues.direction*HIDE_DISTANCE, 0);
 game.release();
 advance(game, .49);
 assert.equal(game.state, 'lessonPassed');
 assert.equal(game.score, 0);
 assert.equal(game.lives, 3);
 advance(game, .41);
 assert.equal(game.state, 'home');
});

test('an expiry between bags resets the three-bag progress before combo activation', () => {
 const {game} = round();
 finishSleepingBag(game);
 assert.equal(game.streak, 1);
 game.cues.window = 60;
 advance(game, 5.01);
 assert.equal(game.streak, 0);
 assert.equal(game.bagCombo, 0);
 assert.equal(game.points, 1);
 assert.equal(game.score, 7);
});
