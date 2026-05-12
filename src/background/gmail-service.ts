// Gmail API service - OAuth authentication and email fetching
// Uses chrome.identity.launchWebAuthFlow() for OAuth 2.0 implicit flow

export interface GmailEmail {
  readonly id: string
  readonly subject: string
  readonly from: string
  readonly body: string
  readonly date: string
}

export interface GmailService {
  readonly authenticate: (clientId: string) => Promise<string>
  readonly fetchRecentEmails: (token: string, maxResults?: number) => Promise<readonly GmailEmail[]>
}

interface GmailMessageListResponse {
  readonly messages?: readonly { id: string; threadId: string }[]
}

interface GmailMessageResponse {
  readonly id: string
  readonly payload: {
    readonly headers: readonly { name: string; value: string }[]
    readonly body?: { readonly data?: string }
    readonly parts?: readonly GmailMessagePart[]
  }
  readonly internalDate: string
}

interface GmailMessagePart {
  readonly mimeType: string
  readonly body?: { readonly data?: string }
  readonly parts?: readonly GmailMessagePart[]
}

function getHeader(headers: readonly { name: string; value: string }[], name: string): string {
  const header = headers.find((h) => h.name.toLowerCase() === name.toLowerCase())
  return header?.value ?? ''
}

function decodeBase64Url(data: string): string {
  const base64 = data.replace(/-/g, '+').replace(/_/g, '/')
  try {
    return decodeURIComponent(
      atob(base64)
        .split('')
        .map((c) => '%' + c.charCodeAt(0).toString(16).padStart(2, '0'))
        .join(''),
    )
  } catch {
    return atob(base64)
  }
}

function extractTextFromParts(parts: readonly GmailMessagePart[]): string {
  const texts: string[] = []

  for (const part of parts) {
    if (part.mimeType === 'text/plain' && part.body?.data) {
      texts.push(decodeBase64Url(part.body.data))
    } else if (part.parts) {
      texts.push(extractTextFromParts(part.parts))
    }
  }

  return texts.join('\n')
}

function extractBody(message: GmailMessageResponse): string {
  // Single-part message
  if (message.payload.body?.data) {
    return decodeBase64Url(message.payload.body.data)
  }

  // Multi-part message
  if (message.payload.parts) {
    return extractTextFromParts(message.payload.parts)
  }

  return ''
}

export function createGmailService(): GmailService {
  async function authenticate(clientId: string): Promise<string> {
    const redirectUrl = chrome.identity.getRedirectURL()

    const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth')
    authUrl.searchParams.set('client_id', clientId)
    authUrl.searchParams.set('redirect_uri', redirectUrl)
    authUrl.searchParams.set('response_type', 'token')
    authUrl.searchParams.set('scope', 'https://www.googleapis.com/auth/gmail.readonly')

    let responseUrl: string | undefined
    try {
      responseUrl = await chrome.identity.launchWebAuthFlow({
        url: authUrl.toString(),
        interactive: true,
      })
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      throw new Error(`OAuth認証エラー: ${msg}\nリダイレクトURI: ${redirectUrl}\nこのURIがGoogle Cloud Consoleに登録されているか確認してください。`)
    }

    if (!responseUrl) {
      throw new Error('認証がキャンセルされました')
    }

    // Extract access_token from hash fragment
    const hashParams = new URLSearchParams(new URL(responseUrl).hash.substring(1))
    const token = hashParams.get('access_token')

    if (!token) {
      throw new Error('アクセストークンの取得に失敗しました')
    }

    return token
  }

  async function fetchRecentEmails(token: string, maxResults: number = 20): Promise<readonly GmailEmail[]> {
    // Fetch message ID list
    const listRes = await fetch(
      `https://www.googleapis.com/gmail/v1/users/me/messages?maxResults=${maxResults}`,
      { headers: { Authorization: `Bearer ${token}` } },
    )

    if (!listRes.ok) {
      if (listRes.status === 401) {
        throw new Error('認証が期限切れです。再度ログインしてください。')
      }
      throw new Error(`Gmail API エラー: ${listRes.status}`)
    }

    const listData: GmailMessageListResponse = await listRes.json()

    if (!listData.messages || listData.messages.length === 0) {
      return []
    }

    // Fetch each message in parallel (batch)
    const emails = await Promise.all(
      listData.messages.map(async (msg) => {
        const msgRes = await fetch(
          `https://www.googleapis.com/gmail/v1/users/me/messages/${msg.id}?format=full`,
          { headers: { Authorization: `Bearer ${token}` } },
        )

        if (!msgRes.ok) return null

        const msgData: GmailMessageResponse = await msgRes.json()
        const headers = msgData.payload.headers

        return {
          id: msgData.id,
          subject: getHeader(headers, 'Subject'),
          from: getHeader(headers, 'From'),
          body: extractBody(msgData),
          date: new Date(Number(msgData.internalDate)).toISOString(),
        } satisfies GmailEmail
      }),
    )

    return emails.filter((e): e is GmailEmail => e !== null)
  }

  return { authenticate, fetchRecentEmails }
}
