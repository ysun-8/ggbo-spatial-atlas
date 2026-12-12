import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import assert from 'node:assert/strict';

// Apply the two November Seurat identity columns without reordering expression indices.
const calls = JSON.parse(readFileSync(new URL('./car-t-identities.json', import.meta.url)));
const root = process.argv[2] || 'dist/client';
for (const [name, call] of Object.entries(calls)) {
  const path = join(root, 'data', name + '.json');
  const data = JSON.parse(readFileSync(path));
  const labels = new Map();
  for (const label of ['myeloid', 'cytokine-response tumor']) {
    for (const barcode of call[label]) labels.set(barcode, label);
  }
  for (const spot of data.spots) {
    const label = labels.get(spot.barcode);
    if (!label) continue;
    spot.identity = label;
    if (spot.annotations) spot.annotations.identity = label;
    labels.delete(spot.barcode);
  }
  assert.equal(labels.size, 0, name + ': missing barcodes');
  const rows = data.spots.map(s => s.barcode + '\t' + s.identity).sort();
  assert.equal(createHash('sha256').update(rows.join('\n')).digest('hex'), call.sha256,
    name + ': identity column differs from the revised Seurat object');
  data.dataset.identities = [...new Set(data.spots.map(s => s.identity))].sort();
  data.dataset.source_object = call.source;
  writeFileSync(path, JSON.stringify(data) + '\n');
  console.log(name, rows.length, 'cell identities verified');
}
