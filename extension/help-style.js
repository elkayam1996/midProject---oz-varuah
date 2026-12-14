// The one visual style for everything the helper draws on a web page: colours, sizes and shapes. No other file holds these values.
(() => {
  // Colour sets: card background, card text, outline colour, dark edge of the outline, dimming of the rest of the page.
  const sets = {
    yellow: { surface: "#101214", text: "#f4f1ea", accent: "#ffd43b", keyline: "#101214", dim: "rgba(9, 12, 18, .74)" },
    soft: { surface: "#15181b", text: "#d9d4c8", accent: "#d9b43a", keyline: "#101214", dim: "rgba(9, 12, 18, .84)" },
    light: { surface: "#f4f1ea", text: "#101214", accent: "#ffd43b", keyline: "#101214", dim: "rgba(9, 12, 18, .74)" },
  };
  const steps = { standard: 1, large: 1.25, largest: 1.5 };
  const defaults = { set: "yellow", step: "standard", enlarge: 1.6 };

  /**
   * Input: one of the two tables above, a name, and what the table holds (for the error text).
   * Work: look the name up among the table's own entries.
   * Output: the entry; throws RangeError for an unknown name.
   */
  function pick(table, name, what) {
    if (!Object.hasOwn(table, name)) throw new RangeError(`Unknown help style ${what}: ${name}`);
    return table[name];
  }

  /**
   * Input: a size step name.
   * Work: compute the room and the distances used to place the helper's pieces around an item at that size.
   * Output: pixel numbers. grow covers the outline, its dark edge and 4px of clear space; cardGap is the distance
   * between the outline box and the card; windowGap is the card's smallest distance from the window edge;
   * pointerInset is the pointer's smallest distance from the card's left corner, pointerEnd keeps it that far from
   * the right side (its own width, the borders and the same inset), and pointerHalf is half the pointer's width.
   */
  function metrics(step) {
    return { grow: 4 * pick(steps, step, "size step") + 6, cardGap: 16, windowGap: 8,
      pointerInset: 16, pointerHalf: 7, pointerEnd: 34 };
  }

  /**
   * Input: {set, step}, a colour set name and a size step name.
   * Work: fill the chosen colours and size into the rules.
   * Output: the CSS text for one shadow root whose content sits inside <div class="oz">.
   */
  function css({ set, step }) {
    const colours = pick(sets, set, "colour set");
    // Yellow text cannot be read on a light card, so that set underlines the kind in the text colour instead.
    const kind = set === "light"
      ? "color: var(--oz-text); text-decoration: underline 3px; text-underline-offset: 4px;"
      : "color: var(--oz-accent);";
    // In .oz-ring the last shadow dims the rest of the page. .oz-card::before is the pointer joining the card to the item.
    // The :host rules leave the element holding the shadow root with no box of its own, whatever the page's rules for
    // div, div::before, div::after or ::backdrop say: an empty, unpainted element that can sit in Chrome's top layer.
    return `:host { all: initial !important; }
:host::before, :host::after { content: none !important; }
:host::backdrop { display: none !important; }
.oz { --oz-surface: ${colours.surface}; --oz-text: ${colours.text}; --oz-accent: ${colours.accent}; --oz-keyline: ${colours.keyline}; --oz-dim: ${colours.dim}; --oz-step: ${pick(steps, step, "size step")};
  font-family: system-ui, -apple-system, "Segoe UI", Roboto, "Noto Sans Hebrew", sans-serif; }
.oz-ring { position: fixed; box-sizing: border-box; pointer-events: none;
  border: calc(4px * var(--oz-step)) solid var(--oz-accent); border-radius: calc(8px + 4px * var(--oz-step));
  box-shadow: 0 0 0 2px var(--oz-keyline), inset 0 0 0 2px var(--oz-keyline), 0 0 0 100vmax var(--oz-dim); }
.oz-card { position: fixed; box-sizing: border-box; max-width: min(460px, 92vw); pointer-events: none;
  padding: calc(12px * var(--oz-step)) calc(18px * var(--oz-step)) calc(14px * var(--oz-step));
  background: var(--oz-surface); color: var(--oz-text); border: 2px solid var(--oz-accent); border-radius: 14px;
  box-shadow: 0 0 0 2px var(--oz-keyline), 0 10px 28px rgba(0, 0, 0, .45); }
.oz-card::before { content: none; position: absolute; left: var(--oz-pointer, 28px); width: 14px; height: 14px;
  background: var(--oz-surface); border: 2px solid var(--oz-accent); transform: rotate(45deg); }
.oz-card.below::before { content: ""; top: -9px; border-right: 0; border-bottom: 0; }
.oz-card.above::before { content: ""; bottom: -9px; border-left: 0; border-top: 0; }
.oz-name { margin: 0; font-size: calc(28px * var(--oz-step)); line-height: 1.22; font-weight: 700; letter-spacing: .005em; overflow-wrap: anywhere; }
.oz-kind { margin: calc(4px * var(--oz-step)) 0 0; font-size: calc(19px * var(--oz-step)); line-height: 1.3; font-weight: 600; ${kind} }
`;
  }

  /**
   * Input: a colour as #rrggbb.
   * Work: apply the WCAG relative luminance formula.
   * Output: the luminance, from 0 (black) to 1 (white).
   */
  function luminance(colour) {
    const [red, green, blue] = [1, 3, 5].map((at) => {
      const channel = parseInt(colour.slice(at, at + 2), 16) / 255;
      return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
  }

  /**
   * Input: two colours as #rrggbb, in either order.
   * Work: compare their luminances as WCAG defines.
   * Output: the contrast ratio, from 1 to 21.
   */
  function contrast(a, b) {
    const [darker, lighter] = [luminance(a), luminance(b)].sort((x, y) => x - y);
    return (lighter + 0.05) / (darker + 0.05);
  }

  const api = { sets, steps, defaults, metrics, css, contrast };
  if (typeof module === "object" && module.exports) module.exports = api;
  else globalThis.ozHelpStyle = api;
})();
