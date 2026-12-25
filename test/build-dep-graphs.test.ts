import { buildDepGraphs } from '../lib';
import { MixJsonResult } from '../lib/types';
import { OutOfSyncError } from '../lib/out-of-sync-error';

describe('buildDepGraphs', () => {
  it('keeps a shared dependency prod when includeDev is true', () => {
    const mixJsonResult = {
      manifest: {
        app: 'demo_app',
        version: '0.1.0',
        deps: [
          ['jason', '~> 1.4'],
          ['credo', '~> 1.7', { only: ['dev', 'test'], runtime: false }],
        ],
      },
      lock: [
        {
          credo: [
            'hex',
            'credo',
            '1.7.19',
            'hash',
            ['mix'],
            [
              [
                'jason',
                '~> 1.0',
                { hex: 'jason', repo: 'hexpm', optional: false },
              ],
            ],
            'hexpm',
            'checksum',
          ],
          jason: [
            'hex',
            'jason',
            '1.4.5',
            'hash',
            ['mix'],
            [],
            'hexpm',
            'checksum',
          ],
        },
        [],
      ],
      apps: null,
      parent_umbrella_manifest: null,
    } as unknown as MixJsonResult;

    for (const includeDev of [false, true]) {
      const { root } = buildDepGraphs(mixJsonResult, includeDev);
      const jason = root
        .toJSON()
        .graph.nodes.find((n) => n.nodeId === 'jason@1.4.5');
      expect(jason?.info?.labels?.scope).toContain('prod');
    }
  });

  describe('broken mix json result should throw', () => {
    const expectedError = /No manifest found/;
    verifyThrowsError('empty', {}, expectedError);
    verifyThrowsError('empty lock', { lock: {} }, expectedError);
  });

  describe('fixtures', () => {
    verifyFixture('simple');
    verifyFixture('out-of-sync-top-level', 'all', false);
    verifyFixture('umbrella', 'all', false, 'all');
    verifyFixture('umbrella/apps/api', true, false);
    verifyFixture('non-hex', false, 'all');

    describe('out-of-sync-top-level should throw', () => {
      const mixJsonResult =
        require('./fixtures/out-of-sync-top-level/mix-result.json') as MixJsonResult;
      verifyThrowsError(
        'out-of-sync-top-level throws',
        mixJsonResult,
        OutOfSyncError,
        'all',
        true,
      );
    });
    describe('out-of-sync-transitive should throw', () => {
      const mixJsonResult =
        require('./fixtures/out-of-sync-transitive/mix-result.json') as MixJsonResult;
      verifyThrowsError(
        'out-of-sync-transitive throws',
        mixJsonResult,
        OutOfSyncError,
        'all',
        'all',
      );
    });
  });
});

type BoolOptions = boolean | 'all';
function verifyFixture(
  name: string,
  includeDev: BoolOptions = 'all',
  strict: BoolOptions = 'all',
  allProjects: BoolOptions = false,
) {
  const includeDevOptions =
    includeDev === 'all' ? [true, false] : [includeDev as boolean];
  const strictOptions = strict === 'all' ? [true, false] : [strict as boolean];
  const allProjectsOptions =
    allProjects === 'all' ? [true, false] : [allProjects as boolean];

  describe(name, () => {
    const mixJsonResult = require(
      `./fixtures/${name}/mix-result.json`,
    ) as MixJsonResult;
    for (const includeDev of includeDevOptions) {
      for (const strict of strictOptions) {
        for (const allProjects of allProjectsOptions) {
          it(`includeDev=${includeDev}, strict=${strict}, allProjects=${allProjects}`, () => {
            const depGraphs = buildDepGraphs(
              mixJsonResult,
              includeDev,
              strict,
              allProjects,
            );

            for (const [key, depGraph] of Object.entries(depGraphs)) {
              expect(depGraph).toMatchSnapshot(key);
            }
          });
        }
      }
    }
  });
}

function verifyThrowsError(
  name: string,
  mixJsonResult: any,
  error: any,
  includeDev: BoolOptions = 'all',
  strict: BoolOptions = 'all',
) {
  const includeDevOptions =
    includeDev === 'all' ? [true, false] : [includeDev as boolean];
  const strictOptions = strict === 'all' ? [true, false] : [strict as boolean];

  for (const includeDev of includeDevOptions) {
    for (const strict of strictOptions) {
      it(`${name}, includeDev=${includeDev}, strict=${strict}`, () => {
        expect(() =>
          buildDepGraphs(mixJsonResult, includeDev, strict),
        ).toThrowError(error);
      });
    }
  }
}
