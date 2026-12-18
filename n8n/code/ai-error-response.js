// Code of the n8n node "AI error response" (copy of what is inside the workflow file).
let reason = 'The AI did not return a usable answer.';

// 1. The call to Gemini itself failed (wrong key, wrong model, request rejected, ...).
const incoming = $input.first()?.json ?? {};
const apiError = incoming.error?.message ?? incoming.error?.description ?? (typeof incoming.error === 'string' ? incoming.error : '');
if (apiError) {
  reason = 'Gemini call failed: ' + String(apiError).slice(0, 300);
} else if (incoming.error) {
  reason = 'Gemini call failed: ' + JSON.stringify(incoming.error).slice(0, 300);
} else if (incoming.ok === false && incoming.error === undefined) {
  reason = 'The AI did not return a usable answer.';
}

// 2. The answer arrived but did not pass the checks (kept by the parse step).
if (incoming.ok === false && typeof incoming.error === 'string') {
  reason = incoming.error;
}

return [{
  json: {
    ok: false,
    httpStatus: 502,
    body: {
      status: 'error',
      code: 'AI_ERROR',
      message: 'The recipes could not be created right now. Please try again in a moment.',
      details: [reason],
    },
  },
}];
