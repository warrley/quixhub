// Hand-authored OpenAPI spec, served at GET /api/docs. Not generated from the
// routes — update this alongside any route/schema change (see the
// quixhub-backend-module and quixhub-db-migration skills).
export const openapiDocument = {
  openapi: '3.0.3',
  info: { title: 'QuixHub API', version: '0.1.0' },
  servers: [{ url: '/api' }],
  paths: {
    '/health': { get: { summary: 'Health check', responses: { '200': { description: 'OK' } } } },

    '/auth/register': {
      post: {
        summary: 'Create an account (@ufc.br / @alu.ufc.br email required)',
        responses: { '201': { description: 'Created' }, '409': { description: 'Email already registered' } },
      },
    },
    '/auth/login': {
      post: { summary: 'Log in', responses: { '200': { description: 'OK' }, '401': { description: 'Invalid credentials' } } },
    },
    '/auth/logout': { post: { summary: 'Log out', responses: { '204': { description: 'No content' } } } },
    '/auth/me': {
      get: { summary: 'Current user', security: [{ cookieAuth: [] }], responses: { '200': { description: 'OK' } } },
    },

    '/disciplines': {
      get: { summary: 'List disciplines with aggregate rating/responses/materialsCount', responses: { '200': { description: 'OK' } } },
      post: { summary: 'Create discipline (admin)', security: [{ cookieAuth: [] }], responses: { '201': { description: 'Created' } } },
    },
    '/disciplines/{id}': {
      get: { summary: 'Get discipline by id', responses: { '200': { description: 'OK' }, '404': { description: 'Not found' } } },
      patch: { summary: 'Update discipline (admin)', security: [{ cookieAuth: [] }], responses: { '200': { description: 'OK' } } },
    },

    '/materials': {
      get: {
        summary: 'List published materials (optionally filtered by disciplineId and/or type, sorted by helpfulCount)',
        parameters: [
          { name: 'disciplineId', in: 'query', required: false, schema: { type: 'string' } },
          { name: 'type', in: 'query', required: false, schema: { type: 'string', enum: ['prova', 'resumo', 'codigo', 'trabalho'] } },
        ],
        responses: { '200': { description: 'OK' } },
      },
      post: {
        summary: 'Upload a material (multipart/form-data, field "file" + metadata fields; status: pending)',
        security: [{ cookieAuth: [] }],
        responses: { '201': { description: 'Created' } },
      },
    },
    '/materials/pending': {
      get: { summary: 'Moderation queue (admin)', security: [{ cookieAuth: [] }], responses: { '200': { description: 'OK' } } },
    },
    '/materials/{id}': {
      get: { summary: 'Get material detail by id', responses: { '200': { description: 'OK' }, '404': { description: 'Not found' } } },
    },
    '/materials/{id}/download': {
      get: { summary: 'Download the file (streamed from local disk)', security: [{ cookieAuth: [] }], responses: { '200': { description: 'OK' } } },
    },
    '/materials/{id}/helpful': {
      post: { summary: 'Mark a material as helpful (idempotent per user)', security: [{ cookieAuth: [] }], responses: { '204': { description: 'No content' } } },
    },
    '/materials/{id}/approve': {
      post: { summary: 'Approve a pending material (admin)', security: [{ cookieAuth: [] }], responses: { '200': { description: 'OK' } } },
    },
    '/materials/{id}/reject': {
      post: { summary: 'Reject a pending material (admin)', security: [{ cookieAuth: [] }], responses: { '200': { description: 'OK' } } },
    },

    '/offerings': {
      get: {
        summary: 'List offerings (discipline+professor+semester) for a discipline',
        parameters: [{ name: 'disciplineId', in: 'query', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'OK' } },
      },
      post: {
        summary: 'Find or create an offering for discipline+professor+semester (lets a student give feedback for a semester that hasn\'t been seeded/imported yet)',
        security: [{ cookieAuth: [] }],
        responses: { '201': { description: 'Created (or existing offering returned)' }, '400': { description: 'Invalid semester format' } },
      },
    },
    '/offerings/search': {
      get: {
        summary: 'Search offerings by discipline name or professor name (empty q lists everything)',
        parameters: [{ name: 'q', in: 'query', required: false, schema: { type: 'string' } }],
        responses: { '200': { description: 'OK' } },
      },
    },
    '/offerings/{id}': {
      get: { summary: 'Get offering by id', responses: { '200': { description: 'OK' }, '404': { description: 'Not found' } } },
    },

    '/feedback': {
      post: {
        summary: 'Submit structured, anonymous feedback for an offering (one per user per offering, voter identity hashed with FEEDBACK_SALT; resubmitting updates it)',
        security: [{ cookieAuth: [] }],
        responses: { '201': { description: 'Created' } },
      },
    },
    '/feedback/offering/{offeringId}/stats': {
      get: { summary: 'Aggregated feedback stats for one offering', responses: { '200': { description: 'OK' } } },
    },
    '/feedback/offering/{offeringId}/comments': {
      get: { summary: 'Anonymous comments for one offering', responses: { '200': { description: 'OK' } } },
    },
    '/feedback/offering/{offeringId}/mine': {
      get: {
        summary: "This user's own feedback for one offering, if any (used to pre-fill the submission form on resubmit)",
        security: [{ cookieAuth: [] }],
        responses: { '200': { description: 'OK' } },
      },
      delete: {
        summary: "Delete this user's own feedback for one offering",
        security: [{ cookieAuth: [] }],
        responses: { '204': { description: 'Deleted' }, '404': { description: 'No feedback to delete' } },
      },
    },
    '/feedback/discipline/{disciplineId}': {
      get: { summary: 'Feedback stats aggregated by professor across every offering of a discipline', responses: { '200': { description: 'OK' } } },
    },
    '/feedback/discipline-stats': {
      get: {
        summary: 'Same as /feedback/discipline/{id}, batched for many disciplines in one round trip (2 queries total instead of N)',
        parameters: [{ name: 'ids', in: 'query', required: true, schema: { type: 'string' }, description: 'Comma-separated discipline ids' }],
        responses: { '200': { description: 'OK' } },
      },
    },

    '/calendar': {
      get: {
        summary: 'List events in a date range',
        parameters: [
          { name: 'from', in: 'query', required: true, schema: { type: 'string', format: 'date' } },
          { name: 'to', in: 'query', required: true, schema: { type: 'string', format: 'date' } },
        ],
        responses: { '200': { description: 'OK' } },
      },
      post: { summary: 'Create a calendar event', security: [{ cookieAuth: [] }], responses: { '201': { description: 'Created' } } },
    },
    '/calendar/{id}/confirmation': {
      post: { summary: 'Confirm or unconfirm attendance', security: [{ cookieAuth: [] }], responses: { '204': { description: 'No content' } } },
    },

    '/menu': {
      get: {
        summary:
          "RU Quixadá menu for one week (Mon–Fri), scraped from the UFC site and cached in memory. Each day has status published | not_published | error; prevWeek/nextWeek are null at the edge of the allowed window (8 weeks back, 2 ahead)",
        parameters: [
          {
            name: 'week',
            in: 'query',
            required: false,
            schema: { type: 'string', format: 'date' },
            description: 'Any date in the wanted week. Defaults to the current week (next week on Sat/Sun), in America/Fortaleza time',
          },
        ],
        responses: { '200': { description: 'OK' }, '400': { description: 'Invalid date or week outside the allowed window' } },
      },
    },
    '/menu/today': {
      get: { summary: "Today's RU Quixadá menu (America/Fortaleza date)", responses: { '200': { description: 'OK' } } },
    },
  },
  components: {
    securitySchemes: {
      cookieAuth: { type: 'apiKey', in: 'cookie', name: 'quixhub_token' },
    },
  },
} as const;
