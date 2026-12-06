// Lists and removes only the Docker resources of the E2E project, with the docker runner injected for testing
import { PROJECT } from './paths.mjs';

/** Names of the containers, volumes or networks that carry the compose label of the project. */
export function projectIds(run, kind, project = PROJECT) {
  const filter = `label=com.docker.compose.project=${project}`;
  const args = {
    containers: ['ps', '-a', '--filter', filter, '--format', '{{.Names}}'],
    volumes: ['volume', 'ls', '--filter', filter, '--format', '{{.Name}}'],
    networks: ['network', 'ls', '--filter', filter, '--format', '{{.Name}}'],
  }[kind];
  return run(args)
    .stdout.split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
}

/** Refuses to continue when anything the project owns is not named after it, so nothing foreign is touched. */
export function assertOnlyOwnResources(run, project = PROJECT) {
  const foreign = [
    ...projectIds(run, 'containers', project).filter((name) => !name.startsWith(`${project}-`)),
    ...projectIds(run, 'volumes', project).filter((name) => !name.startsWith(`${project}_`)),
    ...projectIds(run, 'networks', project).filter((name) => !name.startsWith(`${project}_`)),
  ];
  if (foreign.length > 0) {
    throw new Error(
      `Refusing to remove resources that are not named ${project}: ${foreign.join(', ')}`,
    );
  }
}

/** Removes the project (through `composeDown`) and its images by exact tag, after checking ownership. */
export function removeProjectResources({ run, composeDown, images, project = PROJECT }) {
  assertOnlyOwnResources(run, project);
  composeDown();
  for (const image of images) {
    // The result is ignored on purpose: an image that a container outside the project still uses stays, see remainingImages
    run(['rmi', image]);
  }
}

/** The images of the list that still exist, for example when a container that is not ours keeps one in use. */
export function remainingImages(run, images) {
  return images.filter((image) => run(['image', 'inspect', image]).status === 0);
}

/** Everything of the project that is still present after `down`: containers, volumes, networks and listed images. */
export function remainingResources(run, images, project = PROJECT) {
  return [
    ...projectIds(run, 'containers', project),
    ...projectIds(run, 'volumes', project),
    ...projectIds(run, 'networks', project),
    ...remainingImages(run, images).map((image) => `image ${image}`),
  ];
}
