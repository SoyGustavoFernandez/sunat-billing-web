import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  assertOnlyOwnResources,
  projectIds,
  remainingImages,
  remainingResources,
  removeProjectResources,
} from './resources.mjs';

const PROJECT = 'sunat-e2e';

// Fake docker that answers the label queries from a table and records every call
function fakeDocker(listing) {
  const calls = [];
  const run = (args) => {
    calls.push(args);
    if (args[0] === 'ps') {
      return { stdout: (listing.containers ?? []).join('\n') };
    }

    if (args[0] === 'volume') {
      return { stdout: (listing.volumes ?? []).join('\n') };
    }

    if (args[0] === 'network') {
      return { stdout: (listing.networks ?? []).join('\n') };
    }

    if (args[0] === 'image' && args[1] === 'inspect') {
      return { stdout: '', status: (listing.images ?? []).includes(args[2]) ? 0 : 1 };
    }

    return { stdout: '', status: 0 };
  };
  return { run, calls };
}

const own = {
  containers: ['sunat-e2e-api', 'sunat-e2e-sql', ' sunat-e2e-web '],
  volumes: ['sunat-e2e_sunat_sql_data'],
  networks: ['sunat-e2e_default'],
};

test('projectIds_Containers_FiltersByTheProjectLabelAndTrimsBlanks', () => {
  const { run, calls } = fakeDocker({ containers: ['a', '', ' b '] });
  assert.deepEqual(projectIds(run, 'containers', PROJECT), ['a', 'b']);
  assert.deepEqual(calls[0], [
    'ps',
    '-a',
    '--filter',
    'label=com.docker.compose.project=sunat-e2e',
    '--format',
    '{{.Names}}',
  ]);
});

test('assertOnlyOwnResources_OnlyProjectNames_DoesNotThrow', () => {
  const { run } = fakeDocker(own);
  assert.doesNotThrow(() => {
    assertOnlyOwnResources(run, PROJECT);
  });
});

test('assertOnlyOwnResources_ForeignContainer_ThrowsNamingIt', () => {
  const { run } = fakeDocker({ ...own, containers: [...own.containers, 'sunat-billing-api'] });
  assert.throws(() => {
    assertOnlyOwnResources(run, PROJECT);
  }, /sunat-billing-api/);
});

test('assertOnlyOwnResources_ForeignVolumeOrNetwork_Throws', () => {
  const volume = fakeDocker({ ...own, volumes: ['sunat-billing_sunat_sql_data'] });
  assert.throws(() => {
    assertOnlyOwnResources(volume.run, PROJECT);
  }, /sunat-billing_sunat_sql_data/);
  const network = fakeDocker({ ...own, networks: ['sofia-net'] });
  assert.throws(() => {
    assertOnlyOwnResources(network.run, PROJECT);
  }, /sofia-net/);
});

test('removeProjectResources_OwnResources_RunsComposeDownThenRemovesEachImage', () => {
  const { run, calls } = fakeDocker(own);
  const order = [];
  removeProjectResources({
    run: (args) => {
      if (args[0] === 'rmi') {
        order.push(`rmi:${args[1]}`);
      }

      return run(args);
    },
    composeDown: () => order.push('down'),
    images: ['sunat-e2e-api:e2e', 'sunat-e2e-web:e2e'],
    project: PROJECT,
  });
  assert.deepEqual(order, ['down', 'rmi:sunat-e2e-api:e2e', 'rmi:sunat-e2e-web:e2e']);
  assert.equal(calls.filter((args) => args[0] === 'rmi').length, 2);
});

test('removeProjectResources_ForeignSunatBillingContainer_AbortsWithoutDeletingAnything', () => {
  const { run, calls } = fakeDocker({ ...own, containers: ['sunat-e2e-api', 'sunat-billing-sql'] });
  let downs = 0;
  assert.throws(() => {
    removeProjectResources({
      run,
      composeDown: () => {
        downs += 1;
      },
      images: ['sunat-e2e-api:e2e'],
      project: PROJECT,
    });
  }, /sunat-billing-sql/);
  assert.equal(downs, 0);
  assert.equal(
    calls.some((args) => args[0] === 'rmi' || args[0] === 'rm' || args[0] === 'compose'),
    false,
  );
});

test('removeProjectResources_ForeignSofiaResource_AbortsWithoutDeletingAnything', () => {
  const { run, calls } = fakeDocker({ ...own, volumes: ['sofia-data'] });
  let downs = 0;
  assert.throws(() => {
    removeProjectResources({
      run,
      composeDown: () => {
        downs += 1;
      },
      images: ['sunat-e2e-api:e2e'],
      project: PROJECT,
    });
  }, /sofia-data/);
  assert.equal(downs, 0);
  assert.equal(
    calls.some((args) => args[0] === 'rmi'),
    false,
  );
});

test('projectIds_Volumes_UsesTheExactLabelFilterAndNameFormat', () => {
  const { run, calls } = fakeDocker({ volumes: ['sunat-e2e_sunat_sql_data'] });
  assert.deepEqual(projectIds(run, 'volumes', PROJECT), ['sunat-e2e_sunat_sql_data']);
  assert.deepEqual(calls, [
    [
      'volume',
      'ls',
      '--filter',
      'label=com.docker.compose.project=sunat-e2e',
      '--format',
      '{{.Name}}',
    ],
  ]);
});

test('projectIds_Networks_UsesTheExactLabelFilterAndNameFormat', () => {
  const { run, calls } = fakeDocker({ networks: ['sunat-e2e_default'] });
  assert.deepEqual(projectIds(run, 'networks', PROJECT), ['sunat-e2e_default']);
  assert.deepEqual(calls, [
    [
      'network',
      'ls',
      '--filter',
      'label=com.docker.compose.project=sunat-e2e',
      '--format',
      '{{.Name}}',
    ],
  ]);
});

test('assertOnlyOwnResources_AnyKind_QueriesContainersVolumesAndNetworksOfTheProjectOnly', () => {
  const { run, calls } = fakeDocker(own);
  assertOnlyOwnResources(run, PROJECT);
  assert.deepEqual(
    calls.map((args) => args[0]),
    ['ps', 'volume', 'network'],
  );
  for (const args of calls) {
    assert.equal(args[args.indexOf('--filter') + 1], 'label=com.docker.compose.project=sunat-e2e');
  }
});

test('remainingImages_ImageStillUsedByAForeignContainer_IsReported', () => {
  const { run, calls } = fakeDocker({ images: ['sunat-e2e-api:e2e'] });
  assert.deepEqual(remainingImages(run, ['sunat-e2e-api:e2e', 'sunat-e2e-web:e2e']), [
    'sunat-e2e-api:e2e',
  ]);
  assert.deepEqual(calls[0], ['image', 'inspect', 'sunat-e2e-api:e2e']);
});

test('remainingImages_AllRemoved_ReturnsNothing', () => {
  const { run } = fakeDocker({});
  assert.deepEqual(remainingImages(run, ['sunat-e2e-api:e2e']), []);
});

test('remainingResources_LeftoversOfEveryKind_ListsThemWithTheImages', () => {
  const { run } = fakeDocker({
    containers: ['sunat-e2e-web'],
    volumes: ['sunat-e2e_sunat_sql_data'],
    networks: ['sunat-e2e_default'],
    images: ['sunat-e2e-dbup:e2e'],
  });
  assert.deepEqual(remainingResources(run, ['sunat-e2e-api:e2e', 'sunat-e2e-dbup:e2e'], PROJECT), [
    'sunat-e2e-web',
    'sunat-e2e_sunat_sql_data',
    'sunat-e2e_default',
    'image sunat-e2e-dbup:e2e',
  ]);
});

test('remainingResources_NothingLeft_ReturnsAnEmptyList', () => {
  const { run } = fakeDocker({});
  assert.deepEqual(remainingResources(run, ['sunat-e2e-api:e2e'], PROJECT), []);
});
