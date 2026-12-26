// The four preset bills are the fixed reference for every other check, so their output is pinned.
// Each value below is the SHA-256 of one output over all three localities, recorded at commit 530521d,
// before the practice bill composer and the fair target existed. A change here is a change to what
// every earlier export, digest and screenshot said.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import { analyzeBill } from '../src/ai-appeal-reasoning.js';
import { LOCALITIES } from '../src/data.js';
import { audit } from '../src/engine.js';
import { canonical, makeBundle, makeCsv } from '../src/exchange.js';
import { createCase } from '../src/fixtures.js';
import { buildLetter } from '../src/letter-builder.js';
import { summaryJson, summaryMarkdown } from '../src/summary-card.js';

const OUTPUTS = {
  audit: snapshot => canonical(audit(snapshot)),
  bundle: async snapshot => (await makeBundle(snapshot)).sha256,
  csv: makeCsv,
  json: snapshot => summaryJson(snapshot, audit(snapshot)),
  letter: snapshot => buildLetter(snapshot, audit(snapshot)),
  markdown: snapshot => summaryMarkdown(snapshot, audit(snapshot)),
  reasoning: snapshot => canonical(analyzeBill(snapshot)),
};

async function fingerprint(id, output) {
  const hash = createHash('sha256');
  for (const locality of Object.keys(LOCALITIES)) hash.update(await OUTPUTS[output](createCase(id, locality))).update('\u0000');
  return hash.digest('hex');
}

const PINNED = {
  'demo-er': {
    audit: '4aa79d4868b64b6ccfebd7dfa3b2fde6e4caab02bfbf21ba11e3ad3d9e8dbad0',
    bundle: '202f05cfff4089e282102273c1b64f341864b1e2351665aa4a62a1c5f1196167',
    csv: '261c774b19921739b047e5cc4dfd374f45b5c200930e5592886b8c83b6c747c3',
    json: 'cfabaf12759d1487a0f007f2d495822b85b27ba0bac0ff5cf06c9815b6345f63',
    letter: '66a291eaa3437167f259c7b3386e903e83b68069c4d872808ea01dd847b1896c',
    markdown: 'a2162892ade282aeec36d8997b9a8c2c36c607ccb224ac22589d12a2d19d9529',
    reasoning: 'aece240d97444a8acc269002e8b06dc7ecd625314a3093c662b26c4029acba19',
  },
  'demo-imaging': {
    audit: 'dfc2491039607d4143bf04bb58eabbaccc4487e2d04fe9c0c284dbeb564a7ab9',
    bundle: '6661a7adc83274917cdf2ccb47a98eb1866faeccfd38b93c74e42a67b1fb55c3',
    csv: 'ca034c37d90954cf83791585896c468b8065a3daf9c38038a613d67412dcb5af',
    json: '87b08271c1689a6e522ebfc54ef30fec9ab525f4fc1ea4e8e8145e24d10a674a',
    letter: '82e3eddecf3c22998b4dea8c00b5dbe04cf33802de8e3f6bf13f2e86af475dd8',
    markdown: 'a2fd20b16a9d2b0df8c1cfee3cd923eeac63597e03b0aac1e4cebe1dc604dbc0',
    reasoning: 'fc9918e637b53bf8da139daf37becdfcd19cb8adc609218440cee0d39b5e35be',
  },
  'demo-clean': {
    audit: '2dcc5cad5864efb31b481d32edb061510efcef3880a957ed1fd54ce8f44b974a',
    bundle: '8c813924c474d5140a6a9da0f697bf126fcfeb4b286fbfc651ad0ee595b6c91a',
    csv: '0f6b5c19d99e146da7b8252599186af84f09e8a879e271ab5a9bb2592bbba0b0',
    json: '0b0afc196fb1646d16d3771dddcacc5969633123353b99d25530b1fb9f6c4533',
    letter: '41bf00c6182ef59ac1d178ea03a41bcfcacc6bf7edda3ed3be9371db9243f15f',
    markdown: 'd3cebcd0bcc40e294c4e9d9a5abd8e02f66c4eac81d044d3649bd826b939bc2c',
    reasoning: '5518bb6d6b973357e432a7c7dcdca341b5a4bb8d94f9e59ca292d25e4fb2e529',
  },
  'demo-surprise': {
    audit: 'cec5b0c72e563731880ed4deee26bf2268bae29a17496c9abb0b413e48366767',
    bundle: 'bd255d7844351d9b151a0d42268eef4dd97f5a93e2b04d107fda147f51fee956',
    csv: '2323758f7bc014023daa54b30b4b43af1a9dd3c242f88594c793cffd0c278690',
    json: '1fc2f2ea3e49107e2c2b22a36bb0b6ac2b6e6198503c3368abb2c2dce9cc54f6',
    letter: 'be8e9634ae7fd8f357f559103f6dbe4d4664254b194ccf7ac702fefb3fbc4493',
    markdown: 'a1528e229f17a8c4d8c15ef63a75716e1611316b90aceb8eb8dc93573bf68acb',
    reasoning: '66805c2e2acbef97f1221579e8ae76f827a42e36ab71ce17c5412f36b34aa1e7',
  },
};

for (const [id, outputs] of Object.entries(PINNED)) {
  for (const [output, expected] of Object.entries(outputs)) {
    test(`${id} ${output} is unchanged since commit 530521d`, async () => {
      assert.equal(await fingerprint(id, output), expected);
    });
  }
}

test('every output of every preset bill is pinned', () => {
  assert.deepEqual(Object.keys(PINNED), ['demo-er', 'demo-imaging', 'demo-clean', 'demo-surprise']);
  for (const outputs of Object.values(PINNED)) assert.deepEqual(Object.keys(outputs), Object.keys(OUTPUTS));
});
