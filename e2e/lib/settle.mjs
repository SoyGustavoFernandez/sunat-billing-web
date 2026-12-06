// Waits for the final status of what the seed issued and checks it, telling SUNAT Beta problems from API problems
import { request, sleep } from './http.mjs';

/** Polls a resource until it reaches a final status, the `http` client can be replaced for testing. */
export async function pollFinal({
  api,
  apiKey,
  path,
  finals,
  label,
  timeoutMs,
  intervalMs,
  http = request,
}) {
  const deadline = Date.now() + timeoutMs;
  let lastStatus = 'no answer yet';
  for (;;) {
    const current = await http(api, path, { headers: { 'X-Api-Key': apiKey } }).catch((error) => ({
      status: 0,
      json: null,
      text: String(error),
    }));
    if (current.status === 200 && current.json) {
      lastStatus = String(current.json.status);
      if (finals.has(current.json.status)) {
        return current.json;
      }
    } else if (current.status >= 400 || current.status === 0) {
      throw new Error(
        `The API failed while polling ${label}: HTTP ${String(current.status)} ${current.text.slice(0, 200)}`,
      );
    }

    if (Date.now() > deadline) {
      throw new Error(
        `SUNAT Beta did not answer for ${label} within ${String(timeoutMs / 1000)} s (last status: ${lastStatus}). ` +
          'The API and the portal are not at fault: the external service is slow or down, run the seed again later.',
      );
    }

    await sleep(intervalMs);
  }
}

/** Fails the seed when SUNAT Beta answered something other than what the tests rely on. */
export function expectOutcome(document, status, sunatCode = null) {
  const sameCode = sunatCode === null || String(document.sunatCode) === sunatCode;
  if (document.status !== status || !sameCode) {
    throw new Error(
      `SUNAT Beta answered ${document.status} (code ${String(document.sunatCode)}) for ${document.externalId}, ` +
        `the tests expect ${status}${sunatCode === null ? '' : ` with code ${sunatCode}`}. ` +
        'Check whether SUNAT Beta changed its behavior before suspecting the portal.',
    );
  }
}
