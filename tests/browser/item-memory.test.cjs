// Check that a found item is found again in a fresh short list, and that a different item is never chosen.
const test = require("node:test");
const assert = require("node:assert/strict");
const { describe, findAgain } = require("../../extension/item-memory.js");

const list = [
  {n:1, type:'group', name:'Services', inside:null, place:'screen'},
  {n:2, type:'link', name:'Book appointment', inside:1, place:'screen'},
  {n:3, type:'group', name:'News', inside:null, place:'scroll'},
  {n:4, type:'link', name:'Read more', inside:3, place:'scroll'},
  {n:5, type:'group', name:'Offers', inside:null, place:'scroll'},
  {n:6, type:'link', name:'Read more', inside:5, place:'scroll'},
  {n:7, type:'link', name:'Read more', inside:5, place:'scroll'},
];
const page = 'https://example.test/a?x=1#top';

test('a description holds only the type, the name, the sections and the page', () => {
  const typed = list.map(item => ({...item, value:'050-1234567'}));
  assert.deepEqual(describe(typed, 2, page), {type:'link', name:'Book appointment', sections:['Services'], page:{site:'https://example.test', path:'/a'}});
});

test('the same item is found after the page reloads', () => {
  const moved = [{n:1, type:'text', name:'New', inside:null, place:'screen'}, {n:2, type:'group', name:'services', inside:null, place:'screen'},
    {n:3, type:'link', name:'book  appointment', inside:2, place:'scroll'}];
  assert.equal(findAgain(moved, describe(list, 2, page)), 3);
  assert.equal(findAgain(list, describe(list, 4, page)), 4);
});

test('a different item is never chosen', () => {
  const readMore = describe(list, 4, page), book = describe(list, 2, page);
  assert.equal(findAgain(list.filter(({n}) => n === 5 || n === 6).map((item, index) => ({...item, n:index + 1, inside:index ? 1 : null})), readMore), null);
  assert.equal(findAgain(list, describe(list, 6, page)), null);
  assert.equal(findAgain(list, {...book, name:'Book now'}), null);
  assert.equal(findAgain(list, {...book, type:'button'}), null);
  // Two lines alike when the item was found: the one that is left can be the other one.
  assert.equal(findAgain(list.slice(0, 6), describe(list, 7, page)), null);
});
