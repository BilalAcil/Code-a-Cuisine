// Code of the n8n node "Build email text" (copy of what is inside the workflow file).
const e = $input.first().json;
const lines = [
  'The workflow "' + (e.workflow?.name ?? 'unknown') + '" failed.',
  '',
  'Time: ' + new Date().toISOString(),
  'Failed node: ' + (e.execution?.lastNodeExecuted ?? 'unknown'),
  'Error: ' + (e.execution?.error?.message ?? 'unknown'),
  'Execution: ' + (e.execution?.url ?? 'unknown'),
];
return [{ json: { subject: 'Code a Cuisine: workflow error', text: lines.join('\n') } }];
