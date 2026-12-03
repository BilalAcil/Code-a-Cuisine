// Code of the n8n node "Build success response" (copy of what is inside the workflow file).
const ctx = $('Parse & verify AI answer').first().json;
const quota = {
  remainingForIp: Math.max(ctx.quota.remainingForIp - 1, 0),
  remainingGlobal: Math.max(ctx.quota.remainingGlobal - 1, 0),
  resetsAt: ctx.quota.resetsAt,
};
return [{ json: { httpStatus: 200, body: { status: 'ok', quota, recipes: ctx.recipes } } }];
