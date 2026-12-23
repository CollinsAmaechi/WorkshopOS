export interface ApiResponse<T> {
  success: boolean
  message: string
  data: T
}

export class ApiError extends Error {
  status: number

  constructor(message: string, status: number) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  let response: Response

  try {
    response = await fetch(path, {
      ...options,
      credentials: 'include',
      headers: {
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...options.headers,
      },
    })
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error
    throw new ApiError('Unable to reach WorkshopOS. Check your connection and try again.', 0)
  }

  const result = await response.json().catch(() => null) as ApiResponse<T> | null

  if (!response.ok || !result?.success) {
    throw new ApiError(
      result?.message || (response.ok ? 'The server returned an invalid response.' : 'Request failed. Please try again.'),
      response.status,
    )
  }

  return result.data
}
