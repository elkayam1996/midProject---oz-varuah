// Check what may leave the browser with a quick request, and what a long page keeps.
const assert = require('node:assert/strict');
const test = require('node:test');
const { shortList } = require('../../extension/item-list.js');

test('only named things are listed, with their section and place', () => {
  const {items, sources, cut} = shortList([
    {element_id:'e1', kind:'group', label:'nav', label_complete:false, in_viewport:true, visibility:'visible'},
    {element_id:'e2', kind:'group', label:'Services', label_complete:true, group_id:'e1', in_viewport:true, visibility:'visible'},
    {element_id:'e3', kind:'group', label:'div', label_complete:false, group_id:'e2', in_viewport:true, visibility:'visible'},
    {element_id:'e4', kind:'control', role:'link', label:'Book   appointment', label_complete:true, group_id:'e3', in_viewport:false, visibility:'uncertain'},
    {element_id:'e5', kind:'control', role:'button', label:'button', label_complete:false, in_viewport:true, visibility:'visible'},
    {element_id:'e6', kind:'heading', label:'Opening hours', label_complete:true, in_viewport:true, visibility:'covered'},
    {element_id:'e7', kind:'text', label:'x'.repeat(200), label_complete:true, in_viewport:true, visibility:'visible'},
    // The service refuses a whole list that holds an empty name.
    {element_id:'e8', kind:'text', label:' \n ', label_complete:true, in_viewport:true, visibility:'visible'},
  ]);
  assert.deepEqual(items.slice(0, 3), [
    {n:1, type:'group', name:'Services', inside:null, place:'screen'},
    {n:2, type:'link', name:'Book appointment', inside:1, place:'scroll'},
    {n:3, type:'heading', name:'Opening hours', inside:null, place:'covered'},
  ]);
  assert.equal(items[3].name.length, 80);
  assert.deepEqual(sources.map(source => source.element_id), ['e2', 'e4', 'e6', 'e7']);
  assert.equal(cut, false);
});

// The service refuses a whole request that carries one, such as an emoji the page cut in the middle.
test('half of a two-part character is never in a name', () => {
  const {items, sources} = shortList([{element_id:'e1', kind:'control', role:'link', label:'Sale \ud83d today',
    label_complete:true, in_viewport:true, visibility:'visible'}]);
  assert.ok(items[0].name.isWellFormed() && sources[0].label.isWellFormed());
});

test('nothing but the five fields of an item leaves the element', () => {
  const {items} = shortList([{element_id:'e1', kind:'control', role:'textbox', label:'Password', label_complete:true,
    in_viewport:true, visibility:'visible', value:'hunter2', rects:[{x:1, y:2, width:3, height:4}]}]);
  assert.deepEqual(items, [{n:1, type:'textbox', name:'Password', inside:null, place:'screen'}]);
  assert.ok(!JSON.stringify(items).includes('hunter2'));
});

test('a long page loses off-screen text first and never a control or heading', () => {
  const text = index => ({element_id:`t${index}`, kind:'text', label:`text ${index}`, label_complete:true, in_viewport:false, visibility:'uncertain'});
  const link = {element_id:'last', kind:'control', role:'link', label:'Contact', label_complete:true, in_viewport:false, visibility:'uncertain'};
  const {items, cut} = shortList([...Array.from({length: 10}, (_, index) => text(index)), link], 5);
  assert.equal(items.length, 5);
  assert.equal(cut, true);
  assert.deepEqual(items.at(-1), {n:5, type:'link', name:'Contact', inside:null, place:'scroll'});
  assert.deepEqual(items.slice(0, 4).map(item => item.name), ['text 0', 'text 1', 'text 2', 'text 3']);

  // A page scrolled down: text above and below the window, and the text in it, which goes only when that is not enough.
  const onScreen = index => ({...text(index), label:`on screen ${index}`, in_viewport:true, visibility:'visible'});
  const group = {element_id:'g', kind:'group', label:'Services', label_complete:true, in_viewport:false, visibility:'uncertain'};
  const heading = {element_id:'h', kind:'heading', label:'Opening hours', label_complete:true, in_viewport:false, visibility:'uncertain'};
  const scrolled = shortList([text(0), onScreen(1), onScreen(2), text(3), text(4), group, heading, link], 4);
  assert.deepEqual(scrolled.items.map(item => item.name), ['on screen 1', 'Services', 'Opening hours', 'Contact']);
});
