import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  ROUND_COUNT,
  ROUND_POINTS,
  MAX_SCORE,
  REGISTERED,
  hashSeed,
  dailySeed,
  normalizeSeed,
  smallestAngleDelta,
  poseError,
  correctionFrom,
  compareWithOffset,
  pointsFromError,
  rankFor,
  shareLine,
  missNote,
  buildRound,
  buildGame,
  scoreRound,
  perfectPose,
  totalScore,
  nextRoundIndex,
  difficultyFor,
  motifFor,
  isPerfect,
} from "../register.js";

describe("scoring", () => {
  it("awards a full round when the remaining error is inside the tolerance", () => {
    assert.equal(pointsFromError(0, 1.2), ROUND_POINTS);
    assert.equal(pointsFromError(1.2, 1.2), ROUND_POINTS);
    assert.equal(pointsFromError(1.19, 1.2), ROUND_POINTS);
  });

  it("falls as the remaining error grows", () => {
    const samples = [0.2, 1.2, 2.4, 4, 7, 12].map((err) => pointsFromError(err, 1.2));
    for (let i = 1; i < samples.length; i++) {
      assert.ok(samples[i] <= samples[i - 1], samples.join(","));
    }
    assert.equal(pointsFromError(40, 1.2), 0);
  });

  it("scores a perfect lock at 125 from the geometry", () => {
    const round = buildRound("press", 0);
    const result = scoreRound(round, perfectPose());
    assert.equal(result.points, ROUND_POINTS);
    assert.equal(result.perfect, true);
    assert.equal(result.note, "In register.");
    assert.ok(result.remaining.combined < 1e-9);
    assert.ok(result.againstOffset.combined < 1e-9);
  });

  it("scores every authored round as perfect when registered", () => {
    for (let i = 0; i < ROUND_COUNT; i++) {
      const round = buildRound("cabinet-2026", i);
      const result = scoreRound(round, REGISTERED);
      assert.equal(result.points, ROUND_POINTS, `${round.name} scored ${result.points}`);
      assert.equal(isPerfect(round, REGISTERED), true);
    }
  });

  it("does not award a full round for the offset start pose", () => {
    for (let i = 0; i < ROUND_COUNT; i++) {
      const round = buildRound("start-miss", i);
      const result = scoreRound(round, round.startPose);
      assert.ok(result.points < ROUND_POINTS, `${round.name} start scored ${result.points}`);
      assert.equal(result.perfect, false);
      assert.ok(result.remaining.combined > round.tolerance);
    }
  });

  it("compares the player's correction with the true offset", () => {
    const round = buildRound("offset-compare", 4);
    const locked = { x: 0.1, y: -0.05, rot: 0.2 };
    const remaining = poseError(locked, round.target, round.radius);
    const against = compareWithOffset(round, locked);
    assert.ok(Math.abs(remaining.combined - against.combined) < 1e-9);
    const correction = correctionFrom(round.offset, perfectPose());
    assert.ok(Math.abs(correction.x - round.offset.x) < 1e-9);
    assert.ok(Math.abs(correction.y - round.offset.y) < 1e-9);
    assert.ok(Math.abs(correction.rot - round.offset.rot) < 1e-9);
  });

  it("punishes a leftover shift and a leftover turn", () => {
    const round = buildRound("misses", 5);
    const shifted = scoreRound(round, { x: 3.2, y: 0, rot: 0 });
    const turned = scoreRound(round, { x: 0, y: 0, rot: 4 });
    assert.ok(shifted.points < ROUND_POINTS);
    assert.ok(turned.points < ROUND_POINTS);
    assert.match(shifted.note, /right of the key|left of the key|Almost true/);
    assert.match(turned.note, /clockwise|anticlockwise|Almost true/);
  });

  it("treats a tighter tolerance as a harder lock", () => {
    const loose = pointsFromError(0.7, 1.2);
    const tight = pointsFromError(0.7, 0.36);
    assert.equal(loose, ROUND_POINTS);
    assert.ok(tight < ROUND_POINTS);
  });

  it("names the ranks and the share line", () => {
    assert.equal(rankFor(1000), "Master printer");
    assert.equal(rankFor(920), "Master printer");
    assert.equal(rankFor(848), "Press hand");
    assert.equal(rankFor(600), "Register clerk");
    assert.equal(rankFor(400), "Second pass");
    assert.equal(rankFor(12), "Out of register");
    assert.equal(shareLine(848), "Register 848/1000 · Press hand");
    assert.equal(MAX_SCORE, 1000);
    assert.equal(totalScore([125, 125, 125, 125, 125, 125, 125, 125]), 1000);
  });

  it("measures a signed turn toward register", () => {
    assert.equal(smallestAngleDelta(15, 0), -15);
    assert.equal(smallestAngleDelta(-15, 0), 15);
    assert.equal(smallestAngleDelta(350, 0), 10);
  });
});

describe("seeding", () => {
  it("prints the same job from the same word", () => {
    const a = buildGame("orchard");
    const b = buildGame("orchard");
    assert.deepEqual(
      a.rounds.map((r) => r.offset),
      b.rounds.map((r) => r.offset),
    );
    assert.deepEqual(
      a.rounds.map((r) => r.startPose),
      b.rounds.map((r) => r.startPose),
    );
  });

  it("changes the offset when the word changes", () => {
    const a = buildRound("alpha", 3);
    const b = buildRound("beta", 3);
    const same = a.offset.x === b.offset.x && a.offset.y === b.offset.y && a.offset.rot === b.offset.rot;
    assert.equal(same, false);
  });

  it("uses the date when the seed is blank", () => {
    const day = dailySeed(new Date("2026-12-23T12:00:00"));
    assert.equal(day, "2026-12-23");
    assert.equal(normalizeSeed("  "), dailySeed());
    assert.equal(normalizeSeed("plate"), "plate");
    const blank = buildGame("   ");
    assert.equal(blank.seed, dailySeed());
  });

  it("hashes stably", () => {
    assert.equal(hashSeed("register"), hashSeed("register"));
    assert.notEqual(hashSeed("register"), hashSeed("Register"));
  });
});

describe("round generation", () => {
  it("builds eight rounds with rising difficulty", () => {
    const game = buildGame("rise");
    assert.equal(game.rounds.length, ROUND_COUNT);
    assert.equal(ROUND_COUNT, 8);

    for (let i = 0; i < 3; i++) {
      assert.equal(game.rounds[i].rotate, false);
      assert.equal(game.rounds[i].offset.rot, 0);
    }
    for (let i = 3; i < ROUND_COUNT; i++) {
      assert.equal(game.rounds[i].rotate, true);
      assert.notEqual(game.rounds[i].offset.rot, 0);
    }

    assert.ok(difficultyFor(2).offsetMin > difficultyFor(0).offsetMin);
    assert.ok(difficultyFor(7).offsetMax > difficultyFor(2).offsetMax);

    for (let i = 1; i < ROUND_COUNT; i++) {
      assert.ok(game.rounds[i].tolerance < game.rounds[i - 1].tolerance, `tolerance ${i}`);
      assert.ok(game.rounds[i].nudge < game.rounds[i - 1].nudge, `nudge ${i}`);
      assert.ok(game.rounds[i].fine < game.rounds[i - 1].fine, `fine ${i}`);
      assert.ok(game.rounds[i].grid < game.rounds[i - 1].grid, `grid ${i}`);
    }
  });

  it("keeps each start offset inside its authored band", () => {
    const game = buildGame("bands");
    game.rounds.forEach((round, i) => {
      const diff = difficultyFor(i);
      assert.ok(round.offsetMag >= diff.offsetMin - 1e-9);
      assert.ok(round.offsetMag <= diff.offsetMax + 1e-9);
      assert.equal(round.startPose.x, round.offset.x);
      assert.equal(round.startPose.y, round.offset.y);
      assert.equal(round.startPose.rot, round.offset.rot);
      assert.equal(round.target.x, 0);
      assert.equal(round.target.y, 0);
      assert.equal(round.target.rot, 0);
      if (round.rotate) {
        const mag = Math.abs(round.offset.rot);
        assert.ok(mag >= diff.rotMin - 1e-9);
        assert.ok(mag <= diff.rotMax + 1e-9);
      }
    });
  });

  it("gives each round a motif, a name, and a note", () => {
    const ids = [];
    for (let i = 0; i < ROUND_COUNT; i++) {
      const motif = motifFor(i);
      const round = buildRound("motifs", i);
      assert.equal(round.id, motif.id);
      assert.equal(round.name, motif.name);
      assert.ok(round.dek.length > 12);
      assert.ok(round.radius > 10);
      ids.push(round.id);
    }
    assert.equal(new Set(ids).size, ROUND_COUNT);
  });

  it("advances through eight rounds", () => {
    let i = 0;
    const seen = [];
    while (i < ROUND_COUNT) {
      seen.push(i);
      i = nextRoundIndex(i);
    }
    assert.deepEqual(seen, [0, 1, 2, 3, 4, 5, 6, 7]);
    assert.equal(nextRoundIndex(7), 8);
  });

  it("refuses a round index outside the job", () => {
    assert.throws(() => buildRound("x", -1), RangeError);
    assert.throws(() => buildRound("x", 8), RangeError);
  });

  it("names a miss from the leftover pose, not from a picture", () => {
    const round = buildRound("note", 1);
    assert.equal(missNote(round, REGISTERED), "In register.");
    const note = missNote(round, { x: 4, y: 0.2, rot: 0 });
    assert.match(note, /right of the key/);
  });
});
