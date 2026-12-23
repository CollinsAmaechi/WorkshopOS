type CloudflareEnv = {
  API_ORIGIN?: string
}

type PagesContext = {
  request: Request
  env: CloudflareEnv
}

export async function onRequest({ request, env }: PagesContext): Promise<Response> {
  const apiOrigin = env.API_ORIGIN?.replace(/\/+$/, '')
  if (!apiOrigin) {
    return Response.json(
      { success: false, message: 'API_ORIGIN is not configured for this Pages environment.' },
      { status: 503 },
    )
  }

  const incomingUrl = new URL(request.url)
  const upstreamUrl = new URL(`${incomingUrl.pathname}${incomingUrl.search}`, apiOrigin)
  const headers = new Headers(request.headers)
  headers.delete('host')

  const init: RequestInit = {
    method: request.method,
    headers,
    redirect: 'manual',
  }

  if (request.method !== 'GET' && request.method !== 'HEAD') {
    init.body = request.body
  }

  const upstream = await fetch(new Request(upstreamUrl, init))
  const responseHeaders = new Headers(upstream.headers)

  // The Workers runtime may transparently decompress the upstream response.
  responseHeaders.delete('content-encoding')
  responseHeaders.delete('content-length')

  return new Response(upstream.body, {
    status: upstream.status,
    statusText: upstream.statusText,
    headers: responseHeaders,
  })
}
