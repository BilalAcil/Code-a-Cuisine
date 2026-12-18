// Code of the n8n node "Internal error response" (copy of what is inside the workflow file).
return [{
  json: {
    httpStatus: 500,
    body: { status: 'error', code: 'INTERNAL_ERROR', message: 'Something went wrong on our side. Please try again later.' },
  },
}];
