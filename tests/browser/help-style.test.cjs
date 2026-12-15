// Checks what the help style promises a person with poor eyesight: strong contrast, large text, a thick
// outline and nothing that moves, in every colour set and size.
const test = require("node:test");
const assert = require("node:assert/strict");
const style = require("../../extension/help-style.js");

test("every colour set keeps strong light-against-dark contrast", () => {
  for (const [name, set] of Object.entries(style.sets)) {
    assert.ok(style.contrast(set.text, set.surface) >= 7, `${name}: text on card`);
    assert.ok(style.contrast(set.accent, set.keyline) >= 7, `${name}: outline on its dark edge`);
  }
  // Two known ratios, so that a wrong contrast formula cannot pass the checks above.
  assert.equal(Math.round(style.contrast("#f4f1ea", "#101214") * 10) / 10, 16.6);
  assert.equal(Math.round(style.contrast("#ffd43b", "#101214") * 10) / 10, 13.2);
});

/**
 * Input: a CSS length from the style sheet, either "Npx" or "calc(Npx * var(--oz-step))", and the step number.
 * Work: read the pixel number and apply the step where the length uses it.
 * Output: the length in pixels; fails the test for any other form, so no size goes unchecked.
 */
function pixels(length, step) {
  const found = /^(?:calc\(([\d.]+)px \* var\(--oz-step\)\)|([\d.]+)px)/.exec(length);
  assert.ok(found, `unreadable size: ${length}`);
  return found[1] ? found[1] * step : Number(found[2]);
}

test("every set and size keeps large text, a thick outline and no movement", () => {
  for (const [set, colours] of Object.entries(style.sets)) {
    for (const [step, factor] of Object.entries(style.steps)) {
      const css = style.css({ set, step });
      const name = `${set}, ${step}`;
      for (const [part, colour] of Object.entries(colours)) {
        assert.ok(css.includes(`--oz-${part}: ${colour};`), `${name}: ${part} colour`);
      }
      assert.ok(css.includes(`--oz-step: ${factor};`), `${name}: size`);

      const sizes = [...css.matchAll(/font-size:\s*([^;}]+)/g)].map((match) => pixels(match[1], factor));
      assert.ok(sizes.length > 0 && Math.min(...sizes) >= 19, `${name}: smallest text`);
      // The font shorthand would set a size that the line above does not see.
      assert.doesNotMatch(css, /[{;]\s*font:/);
      const outline = /\.oz-ring\s*\{[^}]*?\sborder:\s*([^;]+)/.exec(css);
      assert.ok(outline && pixels(outline[1], factor) >= 4, `${name}: outline`);
      assert.doesNotMatch(css, /transition|animation|@keyframes/, `${name}: nothing moves`);
      // Without !important, a page rule such as div:empty { display: none } hides the whole helper.
      assert.match(css, /:host\s*\{\s*all:\s*initial\s*!important;/, `${name}: page rules cannot hide the help`);
    }
  }
  assert.throws(() => style.css({ set: "pink", step: "standard" }), RangeError);
  assert.throws(() => style.css({ set: "yellow", step: "huge" }), RangeError);
});
