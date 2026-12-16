/*
 * Jest global setup: makes the results validator OpenAPI spec available to
 * results-validation.contract.spec.ts.
 *
 * The spec is read from hmcts/api-cp-crime-hearing-results-validator at the tag pinned in
 * package.json (resultsValidatorSpec.version), and kept under build/ so later runs
 * do not download it again. To check against a local copy instead (offline, or a spec not
 * yet tagged), set RESULTS_VALIDATOR_SPEC_FILE to its path.
 *
 * This setup runs for every jest run, so it never fails the run itself: when the spec cannot
 * be made available it records why in RESULTS_VALIDATOR_SPEC_ERROR, and only the contract
 * spec fails, with that message.
 */
const { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } = require('fs');
const { join } = require('path');
const { parse } = require('yaml');

const ROOT_DIR = join(__dirname, '..');
const CACHE_DIR = join(ROOT_DIR, 'build', 'results-validator-spec');
const ATTEMPTS = 3;
const TIMEOUT_MS = 10000;
const REQUIRED_SCHEMAS = ['DraftValidationRequest', 'DraftValidationResponse'];

// Read once, before this setup sets the variable itself, so a watch-mode rerun does not
// mistake the downloaded file for an override.
const OVERRIDE = process.env.RESULTS_VALIDATOR_SPEC_FILE;

const specUrl = version =>
  'https://raw.githubusercontent.com/hmcts/api-cp-crime-hearing-results-validator/' +
  `v${version}/src/main/resources/openapi/openapi-spec.yml`;

const describeError = error =>
  error.cause ? `${error.message} (${error.cause.code || error.cause.message})` : error.message;

/** Returns why the content is not the validator's OpenAPI spec, or undefined if it is. */
const specProblem = content => {
  let spec;
  try {
    spec = parse(content);
  } catch (error) {
    return `it is not valid YAML (${error.message})`;
  }
  if (!spec || typeof spec.openapi !== 'string' || !spec.openapi.startsWith('3.')) {
    return 'it is not an OpenAPI 3 document';
  }
  const schemas = (spec.components && spec.components.schemas) || {};
  const missing = REQUIRED_SCHEMAS.filter(name => !schemas[name] || !schemas[name].properties);
  return missing.length ? `it has no properties for ${missing.join(', ')}` : undefined;
};

const download = async url => {
  let lastError;
  for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
      if (response.ok) {
        return await response.text();
      }
      lastError = new Error(`HTTP ${response.status} ${response.statusText}`);
      if (response.status === 404) {
        break;
      }
    } catch (error) {
      lastError = new Error(describeError(error));
    }
  }
  throw lastError;
};

const fetchSpec = async version => {
  const target = join(CACHE_DIR, `openapi-spec-${version}.yml`);
  if (existsSync(target) && !specProblem(readFileSync(target, 'utf8'))) {
    return target;
  }
  const url = specUrl(version);
  let content;
  try {
    content = await download(url);
  } catch (error) {
    throw new Error(`could not download it from ${url}: ${error.message}`);
  }
  const problem = specProblem(content);
  if (problem) {
    throw new Error(`the file downloaded from ${url} is unusable: ${problem}`);
  }
  mkdirSync(CACHE_DIR, { recursive: true });
  const temp = `${target}.${process.pid}.tmp`;
  writeFileSync(temp, content);
  renameSync(temp, target);
  return target;
};

module.exports = async () => {
  delete process.env.RESULTS_VALIDATOR_SPEC_FILE;
  delete process.env.RESULTS_VALIDATOR_SPEC_ERROR;
  const version = JSON.parse(readFileSync(join(ROOT_DIR, 'package.json'), 'utf8'))
    .resultsValidatorSpec.version;
  process.env.RESULTS_VALIDATOR_SPEC_VERSION = version;

  try {
    if (OVERRIDE) {
      if (!existsSync(OVERRIDE)) {
        throw new Error(`RESULTS_VALIDATOR_SPEC_FILE points to a missing file: ${OVERRIDE}`);
      }
      const problem = specProblem(readFileSync(OVERRIDE, 'utf8'));
      if (problem) {
        throw new Error(`RESULTS_VALIDATOR_SPEC_FILE ${OVERRIDE} is unusable: ${problem}`);
      }
      process.env.RESULTS_VALIDATOR_SPEC_FILE = OVERRIDE;
    } else {
      process.env.RESULTS_VALIDATOR_SPEC_FILE = await fetchSpec(version);
    }
  } catch (error) {
    process.env.RESULTS_VALIDATOR_SPEC_ERROR =
      `Results validator OpenAPI spec ${version} is not available: ${error.message}. ` +
      'Check resultsValidatorSpec.version in package.json, or set ' +
      'RESULTS_VALIDATOR_SPEC_FILE to a local copy of the spec.';
  }
};
