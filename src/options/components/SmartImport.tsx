// AI-powered profile data extraction from text, files, clipboard, and Gmail
// Uses Claude API to intelligently extract structured profile data

import { useState, useCallback } from 'react'
import { sendMessage } from '../../popup/hooks/useMessaging.ts'
import type { ExtractedProfileData, GmailEmailData } from '../../types/messages.ts'

interface SmartImportProps {
  readonly profiles: readonly { id: string; name: string; isDefault: boolean }[]
  readonly onImport: (profileId: string, data: ExtractedProfileData) => Promise<void>
}

type ImportMode = 'text' | 'file' | 'clipboard' | 'gmail'

const FIELD_LABELS: Record<string, string> = {
  'basic.lastName': '姓',
  'basic.firstName': '名',
  'basic.lastNameKana': '姓（カナ）',
  'basic.firstNameKana': '名（カナ）',
  'basic.lastNameRomaji': '姓（ローマ字）',
  'basic.firstNameRomaji': '名（ローマ字）',
  'basic.email': 'メールアドレス',
  'basic.emailSub': 'サブメール',
  'basic.phone': '電話番号',
  'basic.phoneMobile': '携帯番号',
  'basic.birthday': '生年月日',
  'basic.gender': '性別',
  'basic.nationality': '国籍',
  'address.postalCode': '郵便番号',
  'address.prefecture': '都道府県',
  'address.city': '市区町村',
  'address.town': '町名・番地',
  'address.building': '建物名',
  'address.country': '国',
  'work.company': '会社名',
  'work.department': '部署',
  'work.title': '役職',
  'work.companyPhone': '会社電話番号',
  'work.companyEmail': '会社メール',
  'work.industry': '業種',
  'financial.bankAccount.bankName': '銀行名（個人）',
  'financial.bankAccount.branchName': '支店名（個人）',
  'financial.bankAccount.accountType': '口座種別（個人）',
  'financial.bankAccount.accountNumber': '口座番号（個人）',
  'financial.bankAccount.accountHolder': '口座名義（個人）',
  'financial.corporateBankAccount.bankName': '銀行名（法人）',
  'financial.corporateBankAccount.branchName': '支店名（法人）',
  'financial.corporateBankAccount.accountType': '口座種別（法人）',
  'financial.corporateBankAccount.accountNumber': '口座番号（法人）',
  'financial.corporateBankAccount.accountHolder': '口座名義（法人）',
  'social.website': 'Webサイト',
  'social.twitter': 'X (Twitter)',
  'social.facebook': 'Facebook',
  'social.linkedin': 'LinkedIn',
  'social.github': 'GitHub',
  'social.instagram': 'Instagram',
}

export default function SmartImport({ profiles, onImport }: SmartImportProps) {
  const [mode, setMode] = useState<ImportMode>('text')
  const [inputText, setInputText] = useState('')
  const [extracting, setExtracting] = useState(false)
  const [extracted, setExtracted] = useState<ExtractedProfileData | null>(null)
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set())
  const [targetProfileId, setTargetProfileId] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)

  // Gmail state
  const [gmailLoading, setGmailLoading] = useState(false)
  const [gmailEmails, setGmailEmails] = useState<readonly GmailEmailData[]>([])
  const [selectedEmailIds, setSelectedEmailIds] = useState<Set<string>>(new Set())

  const handleExtract = useCallback(async (text: string) => {
    if (!text.trim()) {
      setError('テキストを入力してください')
      return
    }
    setExtracting(true)
    setError(null)
    setExtracted(null)
    setSuccessMsg(null)
    try {
      const data = await sendMessage<ExtractedProfileData>({ type: 'EXTRACT_PROFILE', text })
      if (Object.keys(data).length === 0) {
        setError('プロフィール情報が見つかりませんでした')
        return
      }
      setExtracted(data)
      setSelectedKeys(new Set(Object.keys(data)))
    } catch (err) {
      setError(err instanceof Error ? err.message : '抽出に失敗しました')
    } finally {
      setExtracting(false)
    }
  }, [])

  const handleFileUpload = useCallback(async (files: FileList | null) => {
    if (!files || files.length === 0) return
    setError(null)

    const texts: string[] = []
    for (const file of Array.from(files)) {
      try {
        if (file.type.startsWith('text/') || file.name.endsWith('.json') || file.name.endsWith('.csv') || file.name.endsWith('.vcf') || file.name.endsWith('.md')) {
          texts.push(await file.text())
        } else if (file.type === 'application/pdf') {
          texts.push(`[PDFファイル: ${file.name}] ※テキスト抽出は未対応です。テキストとして貼り付けてください。`)
        } else {
          texts.push(`[ファイル: ${file.name}, タイプ: ${file.type}]`)
        }
      } catch {
        texts.push(`[ファイル読み込み失敗: ${file.name}]`)
      }
    }

    const combined = texts.join('\n\n---\n\n')
    setInputText(combined)
    await handleExtract(combined)
  }, [handleExtract])

  const handleClipboard = useCallback(async () => {
    try {
      const text = await navigator.clipboard.readText()
      if (!text.trim()) {
        setError('クリップボードが空です')
        return
      }
      setInputText(text)
      await handleExtract(text)
    } catch {
      setError('クリップボードの読み取りに失敗しました。ブラウザの権限を確認してください。')
    }
  }, [handleExtract])

  const handleGmailFetch = useCallback(async () => {
    setGmailLoading(true)
    setError(null)
    setGmailEmails([])
    setSelectedEmailIds(new Set())
    setExtracted(null)
    setSuccessMsg(null)
    try {
      const emails = await sendMessage<readonly GmailEmailData[]>({ type: 'GMAIL_FETCH_EMAILS', maxResults: 20 })
      if (emails.length === 0) {
        setError('メールが見つかりませんでした')
        return
      }
      setGmailEmails(emails)

      // 自動でAI抽出: 全メールをまとめて解析
      setExtracting(true)
      const combined = emails
        .map((e) => `From: ${e.from}\nSubject: ${e.subject}\nDate: ${e.date}\n\n${e.body}`)
        .join('\n\n===\n\n')
      const data = await sendMessage<ExtractedProfileData>({ type: 'EXTRACT_PROFILE', text: combined })
      if (Object.keys(data).length === 0) {
        setError('メールからプロフィール情報が見つかりませんでした')
      } else {
        setExtracted(data)
        setSelectedKeys(new Set(Object.keys(data)))
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gmail接続に失敗しました')
    } finally {
      setGmailLoading(false)
      setExtracting(false)
    }
  }, [])

  const handleGmailExtract = useCallback(async () => {
    if (selectedEmailIds.size === 0) {
      setError('メールを選択してください')
      return
    }

    const selectedEmails = gmailEmails.filter((e) => selectedEmailIds.has(e.id))
    const combined = selectedEmails
      .map((e) => `From: ${e.from}\nSubject: ${e.subject}\nDate: ${e.date}\n\n${e.body}`)
      .join('\n\n===\n\n')

    await handleExtract(combined)
  }, [selectedEmailIds, gmailEmails, handleExtract])

  const toggleEmailId = useCallback((id: string) => {
    setSelectedEmailIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) {
        next.delete(id)
      } else {
        next.add(id)
      }
      return next
    })
  }, [])

  const handleApply = useCallback(async () => {
    if (!extracted || !targetProfileId) {
      setError('プロフィールを選択してください')
      return
    }
    const entries: [string, string][] = []
    for (const key of selectedKeys) {
      if (extracted[key]) {
        entries.push([key, extracted[key]])
      }
    }
    const filtered: ExtractedProfileData = Object.fromEntries(entries)
    try {
      await onImport(targetProfileId, filtered)
      setSuccessMsg(`${Object.keys(filtered).length}件のデータをプロフィールに反映しました`)
      setExtracted(null)
      setInputText('')
      setGmailEmails([])
      setSelectedEmailIds(new Set())
    } catch (err) {
      setError(err instanceof Error ? err.message : '反映に失敗しました')
    }
  }, [extracted, targetProfileId, selectedKeys, onImport])

  const toggleKey = useCallback((key: string) => {
    setSelectedKeys((prev) => {
      const next = new Set(prev)
      if (next.has(key)) {
        next.delete(key)
      } else {
        next.add(key)
      }
      return next
    })
  }, [])

  const modes: { key: ImportMode; label: string; icon: string }[] = [
    { key: 'text', label: 'テキスト入力', icon: '📝' },
    { key: 'file', label: 'ファイル読込', icon: '📁' },
    { key: 'clipboard', label: 'クリップボード', icon: '📋' },
    { key: 'gmail', label: 'Gmail', icon: '✉️' },
  ]

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold mb-1">AI スマートインポート</h2>
        <p className="text-sm text-gray-500">
          テキスト、ファイル、クリップボード、GmailからAIが自動でプロフィール情報を抽出します。
          メール署名、名刺テキスト、履歴書、CSV、vCardなど、あらゆるフォーマットに対応。
        </p>
      </div>

      {/* Mode selector */}
      <div className="flex gap-2 flex-wrap">
        {modes.map((m) => (
          <button
            key={m.key}
            onClick={() => {
              setMode(m.key)
              setError(null)
              setSuccessMsg(null)
            }}
            className={`flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-medium transition-colors ${
              mode === m.key
                ? 'bg-blue-600 text-white'
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
          >
            <span>{m.icon}</span>
            {m.label}
          </button>
        ))}
      </div>

      {/* Text input mode */}
      {mode === 'text' && (
        <div className="space-y-3">
          <textarea
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder={`例:\n[REDACTED_FULL_NAME]\n[REDACTED_EMAIL]\n[REDACTED_MOBILE]\n〒[REDACTED_POSTAL_CODE] [REDACTED_ADDRESS]\n[REDACTED_COMPANY] [REDACTED_DEPARTMENT] [REDACTED_TITLE]\nhttps://twitter.com/[REDACTED_HANDLE]`}
            rows={10}
            className="w-full rounded-lg border border-gray-300 px-4 py-3 text-sm
              focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20
              resize-y placeholder:text-gray-400"
          />
          <button
            onClick={() => handleExtract(inputText)}
            disabled={extracting || !inputText.trim()}
            className="rounded-lg bg-blue-600 px-6 py-2.5 text-sm font-medium text-white
              hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors"
          >
            {extracting ? 'AI抽出中...' : 'AIで抽出'}
          </button>
        </div>
      )}

      {/* File upload mode */}
      {mode === 'file' && (
        <div className="space-y-3">
          <div className="rounded-lg border-2 border-dashed border-gray-300 p-8 text-center hover:border-blue-400 transition-colors">
            <input
              type="file"
              multiple
              accept=".txt,.csv,.json,.vcf,.md,.html,.xml"
              onChange={(e) => handleFileUpload(e.target.files)}
              className="hidden"
              id="file-upload"
            />
            <label htmlFor="file-upload" className="cursor-pointer">
              <div className="text-4xl mb-2">📁</div>
              <p className="text-sm font-medium text-gray-700">クリックしてファイルを選択</p>
              <p className="text-xs text-gray-500 mt-1">
                TXT, CSV, JSON, vCard, Markdownに対応
              </p>
            </label>
          </div>
          {/* Also allow folder selection */}
          <div className="rounded-lg border-2 border-dashed border-gray-300 p-8 text-center hover:border-green-400 transition-colors">
            <input
              type="file"
              // @ts-expect-error webkitdirectory is non-standard
              webkitdirectory="true"
              onChange={(e) => handleFileUpload(e.target.files)}
              className="hidden"
              id="folder-upload"
            />
            <label htmlFor="folder-upload" className="cursor-pointer">
              <div className="text-4xl mb-2">📂</div>
              <p className="text-sm font-medium text-gray-700">フォルダを選択してスキャン</p>
              <p className="text-xs text-gray-500 mt-1">
                フォルダ内のテキストファイルを一括読み取り
              </p>
            </label>
          </div>
          {extracting && (
            <p className="text-sm text-blue-600">AI抽出中...</p>
          )}
        </div>
      )}

      {/* Clipboard mode */}
      {mode === 'clipboard' && (
        <div className="space-y-3">
          <div className="rounded-lg border border-gray-200 bg-gray-50 p-6 text-center">
            <div className="text-4xl mb-3">📋</div>
            <p className="text-sm text-gray-600 mb-4">
              クリップボードの内容をAIが解析し、プロフィール情報を自動抽出します。
              メール署名や名刺テキストをコピーしてからボタンを押してください。
            </p>
            <button
              onClick={handleClipboard}
              disabled={extracting}
              className="rounded-lg bg-blue-600 px-6 py-2.5 text-sm font-medium text-white
                hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors"
            >
              {extracting ? 'AI抽出中...' : 'クリップボードから抽出'}
            </button>
          </div>
        </div>
      )}

      {/* Gmail mode */}
      {mode === 'gmail' && (
        <div className="space-y-4">
          <div className="rounded-lg border border-gray-200 bg-gray-50 p-6">
            <div className="text-center mb-4">
              <div className="text-4xl mb-2">✉️</div>
              <p className="text-sm text-gray-600">
                Gmailに接続して最近のメールからプロフィール情報を自動抽出します。
                メール署名、注文確認、登録メールなどから名前・住所・電話番号を取得。
              </p>
            </div>

            <div className="flex justify-center">
              <button
                onClick={handleGmailFetch}
                disabled={gmailLoading}
                className="rounded-lg bg-red-500 px-6 py-2.5 text-sm font-medium text-white
                  hover:bg-red-600 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors
                  flex items-center gap-2"
              >
                {gmailLoading && !extracting ? (
                  <>
                    <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                    メール取得中...
                  </>
                ) : extracting ? (
                  <>
                    <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                    AI抽出中...
                  </>
                ) : (
                  'Gmailから自動取得・AI抽出'
                )}
              </button>
            </div>
          </div>

          {/* Email list */}
          {gmailEmails.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold text-gray-800">
                  取得したメール ({gmailEmails.length}件)
                </h3>
                <div className="flex gap-2 text-xs">
                  <button
                    onClick={() => setSelectedEmailIds(new Set(gmailEmails.map((e) => e.id)))}
                    className="text-blue-600 hover:underline"
                  >
                    全選択
                  </button>
                  <button
                    onClick={() => setSelectedEmailIds(new Set())}
                    className="text-gray-500 hover:underline"
                  >
                    全解除
                  </button>
                </div>
              </div>

              <div className="rounded-lg border border-gray-200 divide-y divide-gray-100 max-h-80 overflow-y-auto">
                {gmailEmails.map((email) => (
                  <label
                    key={email.id}
                    className="flex items-start gap-3 px-4 py-3 hover:bg-gray-50 cursor-pointer transition-colors"
                  >
                    <input
                      type="checkbox"
                      checked={selectedEmailIds.has(email.id)}
                      onChange={() => toggleEmailId(email.id)}
                      className="mt-1 h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500 shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-gray-900 truncate">
                        {email.subject || '(件名なし)'}
                      </p>
                      <p className="text-xs text-gray-500 truncate">{email.from}</p>
                      <p className="text-xs text-gray-400">
                        {new Date(email.date).toLocaleString('ja-JP')}
                      </p>
                    </div>
                  </label>
                ))}
              </div>

              <button
                onClick={handleGmailExtract}
                disabled={extracting || selectedEmailIds.size === 0}
                className="rounded-lg bg-blue-600 px-6 py-2.5 text-sm font-medium text-white
                  hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors"
              >
                {extracting
                  ? 'AI抽出中...'
                  : `選択した${selectedEmailIds.size}件からAI抽出`}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Error */}
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4">
          <p className="text-sm text-red-700">{error}</p>
        </div>
      )}

      {/* Success */}
      {successMsg && (
        <div className="rounded-lg border border-green-200 bg-green-50 p-4">
          <p className="text-sm text-green-700">{successMsg}</p>
        </div>
      )}

      {/* Extracted data preview */}
      {extracted && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold text-gray-800">抽出結果</h3>
            <div className="flex gap-2 text-xs">
              <button
                onClick={() => setSelectedKeys(new Set(Object.keys(extracted)))}
                className="text-blue-600 hover:underline"
              >
                全選択
              </button>
              <button
                onClick={() => setSelectedKeys(new Set())}
                className="text-gray-500 hover:underline"
              >
                全解除
              </button>
            </div>
          </div>

          <div className="rounded-lg border border-gray-200 divide-y divide-gray-100">
            {Object.entries(extracted).map(([key, value]) => (
              <label
                key={key}
                className="flex items-center gap-3 px-4 py-3 hover:bg-gray-50 cursor-pointer transition-colors"
              >
                <input
                  type="checkbox"
                  checked={selectedKeys.has(key)}
                  onChange={() => toggleKey(key)}
                  className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                />
                <span className="w-40 text-sm font-medium text-gray-600 shrink-0">
                  {FIELD_LABELS[key] ?? key}
                </span>
                <span className="text-sm text-gray-900 truncate">{value}</span>
              </label>
            ))}
          </div>

          {/* Target profile selection */}
          <div className="flex items-center gap-3">
            <label className="text-sm font-medium text-gray-600 shrink-0">反映先プロフィール:</label>
            <select
              value={targetProfileId}
              onChange={(e) => setTargetProfileId(e.target.value)}
              className="flex-1 rounded-lg border border-gray-300 px-3 py-2.5 text-sm
                focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            >
              <option value="">選択してください</option>
              {profiles.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}{p.isDefault ? ' (デフォルト)' : ''}
                </option>
              ))}
            </select>
          </div>

          <button
            onClick={handleApply}
            disabled={selectedKeys.size === 0 || !targetProfileId}
            className="w-full rounded-lg bg-green-600 px-6 py-3 text-sm font-medium text-white
              hover:bg-green-700 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors"
          >
            選択した{selectedKeys.size}件をプロフィールに反映
          </button>
        </div>
      )}
    </div>
  )
}
