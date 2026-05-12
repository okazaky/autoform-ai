// Postal code → address lookup using zipcloud API (free, no key required)
// API: https://zipcloud.ibsnet.co.jp/doc/api

interface ZipCloudResult {
  readonly address1: string  // 都道府県
  readonly address2: string  // 市区町村
  readonly address3: string  // 町域
}

interface ZipCloudResponse {
  readonly status: number
  readonly results: readonly ZipCloudResult[] | null
}

export interface PostalCodeAddress {
  readonly prefecture: string
  readonly city: string
  readonly town: string
}

/**
 * Lookup address by Japanese postal code.
 * Accepts formats: "1000001" or "100-0001"
 * Returns null if not found or invalid.
 */
export async function lookupPostalCode(postalCode: string): Promise<PostalCodeAddress | null> {
  const cleaned = postalCode.replace(/-/g, '').replace(/[０-９]/g, (c) =>
    String.fromCharCode(c.charCodeAt(0) - 0xFF10 + 0x30)
  )

  if (!/^\d{7}$/.test(cleaned)) return null

  try {
    const res = await fetch(`https://zipcloud.ibsnet.co.jp/api/search?zipcode=${cleaned}`)
    if (!res.ok) return null

    const data: ZipCloudResponse = await res.json()
    if (!data.results || data.results.length === 0) return null

    const result = data.results[0]
    return {
      prefecture: result.address1,
      city: result.address2,
      town: result.address3,
    }
  } catch {
    return null
  }
}
