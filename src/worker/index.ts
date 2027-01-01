export default {
  fetch: (request: Request, env: { ASSETS?: Fetcher }) =>
    env.ASSETS ? env.ASSETS.fetch(request) : new Response('Not found', { status: 404 }),
}
