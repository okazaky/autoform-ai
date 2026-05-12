// Claude API key + Google Client ID settings section

import { useState } from 'react'
import { useApiKey } from '../hooks/useApiKey.ts'
import { useGoogleClientId } from '../hooks/useGoogleClientId.ts'

export default function ApiKeySection() {
  const { apiKey, loading: apiLoading, saving: apiSaving, error: apiError, saveApiKey } = useApiKey()
  const { clientId, loading: googleLoading, saving: googleSaving, error: googleError, saveClientId } = useGoogleClientId()

  const [apiInput, setApiInput] = useState<string | null>(null)
  const [googleInput, setGoogleInput] = useState<string | null>(null)
  const [apiSaved, setApiSaved] = useState(false)
  const [googleSaved, setGoogleSaved] = useState(false)

  const apiDisplayValue = apiInput ?? apiKey
  const googleDisplayValue = googleInput ?? clientId

  async function handleSaveApi() {
    try {
      await saveApiKey(apiDisplayValue)
      setApiInput(null)
      setApiSaved(true)
      setTimeout(() => setApiSaved(false), 2000)
    } catch {
      // Error handled by hook
    }
  }

  async function handleSaveGoogle() {
    try {
      await saveClientId(googleDisplayValue)
      setGoogleInput(null)
      setGoogleSaved(true)
      setTimeout(() => setGoogleSaved(false), 2000)
    } catch {
      // Error handled by hook
    }
  }

  if (apiLoading || googleLoading) {
    return <div className="text-sm text-gray-500">読み込み中...</div>
  }

  const apiHasChanges = apiInput !== null && apiInput !== apiKey
  const googleHasChanges = googleInput !== null && googleInput !== clientId

  return (
    <div className="space-y-8">
      {/* Claude API Key */}
      <div className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold">Claude APIキー設定</h2>
          <p className="text-sm text-gray-500">
            フォームのAI分析に使用するAnthropic APIキーを設定してください。
          </p>
        </div>

        <div className="space-y-2">
          <label className="block text-sm font-medium text-gray-700">APIキー</label>
          <input
            type="password"
            value={apiDisplayValue}
            onChange={(e) => setApiInput(e.target.value)}
            placeholder="[REDACTED_API_KEY]"
            className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm
              focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-colors"
          />
        </div>

        {apiError && <p className="text-sm text-red-600">{apiError}</p>}

        <div className="flex items-center gap-3">
          <button
            onClick={handleSaveApi}
            disabled={apiSaving || !apiHasChanges}
            className="rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white
              hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors"
          >
            {apiSaving ? '保存中...' : '保存'}
          </button>
          {apiSaved && <span className="text-sm text-green-600">保存しました</span>}
        </div>
      </div>

      {/* Divider */}
      <div className="border-t border-gray-200" />

      {/* Google Client ID */}
      <div className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold">Gmail連携設定</h2>
          <p className="text-sm text-gray-500">
            Gmailからプロフィール情報を自動取得するにはGoogle OAuth Client IDが必要です。
          </p>
        </div>

        <div className="space-y-2">
          <label className="block text-sm font-medium text-gray-700">Google OAuth Client ID</label>
          <input
            type="text"
            value={googleDisplayValue}
            onChange={(e) => setGoogleInput(e.target.value)}
            placeholder="[REDACTED_GOOGLE_CLIENT_ID]"
            className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm
              focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-colors"
          />
        </div>

        {googleError && <p className="text-sm text-red-600">{googleError}</p>}

        <div className="flex items-center gap-3">
          <button
            onClick={handleSaveGoogle}
            disabled={googleSaving || !googleHasChanges}
            className="rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white
              hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors"
          >
            {googleSaving ? '保存中...' : '保存'}
          </button>
          {googleSaved && <span className="text-sm text-green-600">保存しました</span>}
        </div>

        {/* Setup instructions */}
        <details className="rounded-lg border border-gray-200 bg-gray-50">
          <summary className="cursor-pointer px-4 py-3 text-sm font-medium text-gray-700 hover:text-gray-900">
            Google Cloud Console設定手順
          </summary>
          <div className="px-4 pb-4 text-sm text-gray-600 space-y-2">
            <ol className="list-decimal pl-5 space-y-1.5">
              <li>Google Cloud Consoleにアクセス</li>
              <li>新しいプロジェクトを作成（または既存を選択）</li>
              <li>「APIとサービス」→「ライブラリ」→ Gmail API を有効化</li>
              <li>「APIとサービス」→「認証情報」→「認証情報を作成」→「OAuthクライアントID」</li>
              <li>アプリケーションの種類:「ウェブアプリケーション」を選択</li>
              <li>承認済みリダイレクトURIに以下を追加:</li>
            </ol>
            <div className="rounded bg-gray-100 px-3 py-2 font-mono text-xs break-all select-all">
              {`https://${chrome?.runtime?.id ?? '<拡張機能ID>'}.chromiumapp.org/`}
            </div>
            <p className="text-xs text-gray-500">
              ※ 拡張機能IDは chrome://extensions で確認できます。
              OAuth同意画面の設定（テスト用ユーザー追加）も必要です。
            </p>
          </div>
        </details>
      </div>
    </div>
  )
}
