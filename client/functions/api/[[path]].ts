interface PagesContext {
  request: Request;
  env: {
    API_ORIGIN: string;
  };
}

export async function onRequest({ request, env }: PagesContext): Promise<Response> {
  if (!env.API_ORIGIN) {
    return new Response(
      JSON.stringify({ success: false, message: "API service is not configured" }),
      {
        status: 503,
        headers: { "Content-Type": "application/json" },
      },
    );
  }

  const incomingUrl = new URL(request.url);
  const upstreamUrl = new URL(
    incomingUrl.pathname + incomingUrl.search,
    env.API_ORIGIN,
  );

  return fetch(new Request(upstreamUrl.toString(), request));
}
