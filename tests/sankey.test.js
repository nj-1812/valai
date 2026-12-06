const test = require('node:test');
const assert = require('node:assert/strict');
const data = require('./fixtures/demo-case-data.js');
const T = require('../js/lib/trace.js');
const Al = require('../js/lib/allocation.js');
const SK = require('../js/lib/sankey.js');
const trail = T.buildTrail(data);

['FIFO', 'LIFO'].forEach(method => {
  const alloc = Al.allocate(data, trail, method);
  const m = SK.buildSankey(data, trail, alloc);
  const node = id => m.nodes.find(n => n.id === id);

  test(method + ': every rupee that left the victim ends in exactly one place', () => {
    assert.equal(node(m.victim).out, alloc.totals.victimLoss);
    assert.equal(m.sinkTotal, alloc.totals.victimLoss);
    assert.equal(node('cash').in, alloc.totals.withdrawn);
    assert.equal(node('held').in, alloc.totals.estTraceable);
    assert.equal(node('unres').in, alloc.totals.unresolved);
  });

  test(method + ': each account passes on exactly what it received', () => {
    assert.deepEqual(m.imbalance, []);
    m.nodes.filter(n => n.kind !== 'victim' && n.kind !== 'sink').forEach(n => assert.equal(n.in, n.out, n.id));
  });

  test(method + ': bands carry only the victim share, with the link class of the transfer', () => {
    m.links.forEach(l => assert.ok(l.value > 0, l.id));
    const t3 = m.links.find(l => l.id === 'T3');
    assert.equal(t3.cls, trail.edges.find(e => e.txn.id === 'T3').link.cls);
    assert.ok(!m.nodes.some(n => n.id === 'A5120'), 'innocent shop with no victim money is not drawn');
  });

  test(method + ': layout keeps proportions and stays inside the box', () => {
    const L = SK.layoutSankey(m, { width: 900, height: 480 });
    m.links.forEach(l => assert.ok(Math.abs(l.th - l.value * L.k) < 1e-6));
    m.nodes.forEach(n => { assert.ok(n.y >= 0 && n.y + n.h <= 480 + 1e-6, n.id + ' vertical'); assert.ok(n.x >= 0 && n.x + n.w <= 900, n.id + ' horizontal'); });
    // band stacks never exceed their node
    m.nodes.forEach(n => {
      const outs = m.links.filter(l => l.source === n.id), ins = m.links.filter(l => l.target === n.id);
      outs.forEach(l => assert.ok(l.sy >= n.y - 1e-6 && l.sy + l.th <= n.y + n.h + 1e-6, l.id + ' out'));
      ins.forEach(l => assert.ok(l.ty >= n.y - 1e-6 && l.ty + l.th <= n.y + n.h + 1e-6, l.id + ' in'));
    });
  });
});
