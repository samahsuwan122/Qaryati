const path = require('node:path');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const YAML = require('yaml');
const SwaggerParser = require('@apidevtools/swagger-parser');

async function main() {
  const filename = path.resolve('docs/api/villages-geography.openapi.yaml');
  const document = YAML.parseDocument(readFileSync(filename, 'utf8'), { uniqueKeys: true });
  assert.deepEqual(document.errors, [], 'YAML must parse without duplicate keys or syntax errors.');
  const api = await SwaggerParser.validate(document.toJS());
  const methods = new Set(['get', 'post', 'patch', 'delete']);
  const operations = Object.values(api.paths).flatMap(item => Object.entries(item).filter(([key]) => methods.has(key)).map(([, value]) => value));
  assert.equal(operations.length, 27, 'Document every implemented module operation.');
assert.ok(api.components?.securitySchemes?.BearerAuth, 'Declare the Bearer JWT security scheme.');
for (const operation of operations) {
  assert.ok(
    operation.security?.some(requirement => Object.prototype.hasOwnProperty.call(requirement, 'BearerAuth')),
    `Operation ${operation.operationId} must require Bearer JWT authentication.`,
  );
}
  assert.equal(new Set(operations.map(operation => operation.operationId)).size, operations.length);
  for (const operation of operations) assert.ok(operation.responses['500'], 'Document unexpected errors.');
  console.log(`OpenAPI 3.0.3 valid: ${operations.length} operations; local references resolved; unique operation IDs.`);
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
